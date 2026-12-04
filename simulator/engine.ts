import {demoConfig,type Message,type Live,type Stroke} from '../shared/protocol';
import {capacitorEnergyMJ,evaluate,PowerIntegrator} from '../shared/measurement';
export type Scenario='pass'|'fail'|'sensor_error'|'negative'|'partial';
export class Simulator {
 config={...demoConfig}; auto=false;position=0;voltage=2;id=0;time=0;boot=`sim-${Date.now()}`;
 private active:{start:number;v0:number;position0:number;direction:'extension'|'retraction';kind:Scenario;integration:PowerIntegrator;errorSent:boolean}|null=null;
 private nextStroke=1200;private lastLive=-1000;private lastHeartbeat=0;
 constructor(private emit:(m:Message)=>void){}
 private base(){return{protocol_version:1 as const,device_id:'kinetic-simulator',boot_id:this.boot,t_ms:this.time,measurement_mode:'simulation' as const};}
 announce(){this.emit({...this.base(),type:'connected',firmware:'desktop-simulator/1.0.0'});this.emit({...this.base(),type:'config',config:this.config});this.emit({...this.base(),type:'calibration',verified:false,message:'Synthetic readings only. Example capacitor: 10,000 µF / 5.5 V.'});}
 trigger(kind:Scenario='pass'){if(this.active)return false;this.id++;const direction=this.position>12?'retraction':'extension';this.active={start:this.time,v0:this.voltage,position0:this.position,direction,kind,integration:new PowerIntegrator(this.config.max_sample_gap_ms),errorSent:false};this.active.integration.add(this.time,this.voltage+.5,0);this.emit({...this.base(),type:'stroke_started',stroke_id:this.id,direction});return true;}
 tick(dtMS=5){this.time+=dtMS;const a=this.active;let v:number|null=this.voltage+.5,i:number|null=0,power=0;let state:Live['state']='IDLE';let duration:number|null=null;let disp:number|null=null;let delivered:number|null=null;let stored:number|null=null;
 if(a){const elapsed=this.time-a.start;const f=Math.min(elapsed/500,1);const travel=a.kind==='partial'?12:25;this.position=a.position0+(a.direction==='extension'?1:-1)*travel*(1-Math.cos(Math.PI*f))*.5;duration=Math.min(elapsed,500)/1000;disp=Math.abs(this.position-a.position0);state=elapsed<500?'STROKE_IN_PROGRESS':'SETTLING';
 const targetMJ=a.kind==='fail'?24:52;power=elapsed<=500?targetMJ*4*Math.sin(Math.PI*f)**2:0;
 i=power/1000/v;a.integration.add(this.time,v,i);
 const net=a.integration.energyMJ*(a.kind==='negative'?-.2:.85);const initial=capacitorEnergyMJ(.01,a.v0)!;this.voltage=Math.sqrt(Math.max(0,2*(initial+net)/1000/.01));
 if(a.kind==='sensor_error'&&elapsed>=200&&elapsed<=350){i=null;a.integration.invalid=true;if(!a.errorSent){a.errorSent=true;this.emit({...this.base(),type:'sensor_error',code:'SIMULATED_SENSOR_ERROR',message:'Injected current-sensor dropout; result must be INCONCLUSIVE.'});}}
 delivered=a.integration.energyMJ;stored=capacitorEnergyMJ(.01,this.voltage)!-initial;
 if(elapsed>=580){const errors=a.kind==='sensor_error'?['Simulated current sensor dropout']:[];const s:Stroke={...this.base(),type:'stroke',stroke_id:this.id,direction:a.direction,displacement_mm:disp,displacement_source:'simulated',duration_s:.5,window_duration_s:elapsed/1000,delivered_energy_mj:a.integration.energyMJ,generator_energy_mj:null,stored_energy_delta_mj:null,capacitor_voltage_initial:a.v0,capacitor_voltage_final:this.voltage,capacitor_energy_initial_mj:null,capacitor_energy_final_mj:null,peak_power_mw:a.integration.peakMW,average_power_mw:a.integration.energyMJ/(elapsed/1000),efficiency_pct:null,efficiency_reason:'',required_energy_mj:null,achievement_pct:null,result:'INCONCLUSIVE',evaluation_provisional:true,valid:!a.integration.invalid,errors,sample_count:a.integration.count,max_sample_gap_ms:a.integration.maxGapMS};this.emit(evaluate(s,this.config));this.active=null;this.nextStroke=this.time+1900;state='STROKE_COMPLETED';}
 }else{if(this.voltage>2)this.voltage=2+(this.voltage-2)*Math.exp(-dtMS/500);if(this.auto&&this.time>=this.nextStroke)this.trigger(this.id%4===2?'fail':'pass');}
 if(this.time-this.lastLive>=100){this.lastLive=this.time;this.emit({...this.base(),type:'live',state,position_mm:this.position,position_source:'simulated',endpoint:'unknown',direction:a?.direction??'unknown',capacitor_voltage:this.voltage,capacitor_energy_mj:capacitorEnergyMJ(.01,this.voltage),voltage_v:v,current_a:i,power_mw:i===null?null:power,stroke_id:this.id,displacement_mm:disp,duration_s:duration,delivered_energy_mj:delivered,stored_energy_delta_mj:stored});}
 if(this.time-this.lastHeartbeat>=1000){this.lastHeartbeat=this.time;this.emit({...this.base(),type:'heartbeat'});}
 }
 get busy(){return this.active!==null;}
}
