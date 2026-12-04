import type {Configuration,Stroke} from './protocol';
export function capacitorEnergyMJ(c:number|null,v:number|null):number|null {return c!==null&&v!==null&&Number.isFinite(c)&&c>0&&Number.isFinite(v)&&v>=0?.5*c*v*v*1000:null;}
export function dividerVoltage(raw:number,adcBits:number,referenceV:number,r1:number,r2:number){if(!Number.isInteger(adcBits)||adcBits<1||adcBits>24||![raw,referenceV,r1,r2].every(Number.isFinite)||referenceV<=0||r1<0||r2<=0||raw<0||raw>2**adcBits-1)throw Error('Invalid ADC/divider configuration or sample');return raw/(2**adcBits-1)*referenceV*(r1+r2)/r2;}
export class PowerIntegrator {
 energyMJ=0;peakMW=0;count=0;maxGapMS=0;invalid=false;private last:{t:number;p:number}|null=null;
 constructor(public maxAllowedGapMS=30){}
 add(tMS:number,v:number|null,i:number|null){if(!Number.isFinite(tMS)||v===null||i===null||!Number.isFinite(v)||!Number.isFinite(i)){this.invalid=true;this.last=null;return;}
 const p=v*i*1000;this.peakMW=Math.max(this.peakMW,p);this.count++;
 if(this.last){const dt=tMS-this.last.t;if(dt<=0){this.invalid=true;return;}this.maxGapMS=Math.max(this.maxGapMS,dt);if(dt>this.maxAllowedGapMS)this.invalid=true;this.energyMJ+=(p+this.last.p)*.5*dt/1000;}this.last={t:tMS,p};
 }
}
export function evaluate(s:Stroke,c:Configuration):Stroke{
 const r={...s,errors:[...s.errors],evaluation_provisional:!c.requirement_confirmed||!c.scaling_confirmed};
 r.capacitor_energy_initial_mj=capacitorEnergyMJ(c.capacitor_capacitance_f,r.capacitor_voltage_initial);
 r.capacitor_energy_final_mj=capacitorEnergyMJ(c.capacitor_capacitance_f,r.capacitor_voltage_final);
 r.stored_energy_delta_mj=r.capacitor_energy_initial_mj!==null&&r.capacitor_energy_final_mj!==null?r.capacitor_energy_final_mj-r.capacitor_energy_initial_mj:null;
 const add=(e:string)=>{if(!r.errors.includes(e))r.errors.push(e);};
 if(c.measurement_point!=='conditioned_generator')r.generator_energy_mj=null;
 if(c.measurement_point!=='after_rectifier')r.delivered_energy_mj=null;
 if([r.capacitor_voltage_initial,r.capacitor_voltage_final].some(v=>v!==null&&c.capacitor_voltage_rating!==null&&v>c.capacitor_voltage_rating))add('Capacitor voltage exceeds configured rating');
 if(r.capacitor_energy_initial_mj===null||r.capacitor_energy_final_mj===null)add('Capacitor voltage or calibrated capacitance is unavailable');
 if(c.measurement_point==='unconfirmed')add('Electrical measurement boundary is unconfirmed');
 if(r.duration_s<=0||r.window_duration_s<=0)add('Invalid stroke time window');
 if(r.sample_count<2||r.max_sample_gap_ms>c.max_sample_gap_ms)add('Insufficient samples or sampling gap');
 if(r.measurement_mode==='real'&&(!c.calibration_verified||!c.bandwidth_verified))add('Calibration or sensor bandwidth is unverified');
 const delivered=c.measurement_point==='conditioned_generator'?r.generator_energy_mj:r.delivered_energy_mj;
 r.efficiency_pct=null;r.efficiency_reason='Compatible delivered and stored energy measurements are required';
 if(c.boundary_compatible&&delivered!==null&&delivered>0&&r.stored_energy_delta_mj!==null&&r.errors.length===0){r.efficiency_pct=r.stored_energy_delta_mj/delivered*100;r.efficiency_reason='Same electrical accounting window';if(r.efficiency_pct>100.001){add('Efficiency above 100%: check measurement boundaries, uncertainty and calibration');r.efficiency_reason='Physically implausible result — do not use as efficiency';}}
 r.valid=r.valid&&r.errors.length===0;
 r.required_energy_mj=r.displacement_mm!==null&&r.displacement_mm>0?c.energy_per_25mm_mj*r.displacement_mm/25:null;
 const energy=c.acceptance_metric==='stored'?r.stored_energy_delta_mj:c.acceptance_metric==='generator'?r.generator_energy_mj:r.delivered_energy_mj;
 r.achievement_pct=energy!==null&&r.required_energy_mj!==null?100*energy/r.required_energy_mj:null;
 const eligible=r.displacement_source==='measured'||r.displacement_source==='fixed_endpoint'||(r.measurement_mode==='simulation'&&r.displacement_source==='simulated');
 const travelOK=r.displacement_mm!==null&&r.displacement_mm>=c.min_stroke_mm&&r.displacement_mm<=c.max_stroke_mm;
 r.result=r.valid&&eligible&&travelOK&&energy!==null&&r.required_energy_mj!==null?(energy>=r.required_energy_mj?'PASS':'FAIL'):'INCONCLUSIVE';
 return r;
}
export function summary(strokes:Stroke[],currentCapMJ:number|null){const valid=strokes.filter(s=>s.valid);const es=valid.map(s=>s.delivered_energy_mj).filter((v):v is number=>v!==null);const efficiencies=valid.filter(s=>s.efficiency_pct!==null&&s.efficiency_pct<=100).map(s=>s.efficiency_pct!);return{total:strokes.length,valid:valid.length,pass:strokes.filter(s=>s.result==='PASS').length,fail:strokes.filter(s=>s.result==='FAIL').length,inconclusive:strokes.filter(s=>s.result==='INCONCLUSIVE').length,delivered_mj:es.reduce((a,b)=>a+b,0),current_capacitor_mj:currentCapMJ,cumulative_stored_delta_mj:valid.reduce((a,s)=>a+(s.stored_energy_delta_mj??0),0),average_delivered_mj:es.length?es.reduce((a,b)=>a+b,0)/es.length:null,highest_delivered_mj:es.length?Math.max(...es):null,average_efficiency_pct:efficiencies.length?efficiencies.reduce((a,b)=>a+b,0)/efficiencies.length:null};}
