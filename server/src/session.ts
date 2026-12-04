import {randomUUID} from 'node:crypto';
import {unknownConfig,type Snapshot,type Message,type Stroke,type ServerEvent} from '../../shared/protocol';
import {evaluate} from '../../shared/measurement';
export class Session {
 state:Snapshot;private seen=new Set<string>();private configured=false;
 constructor(private publish:(event:ServerEvent)=>void,private persist:(state:Snapshot)=>void=()=>{}){this.state=this.fresh();}
 private fresh():Snapshot{return{type:'snapshot',session_id:randomUUID(),started_at:new Date().toISOString(),config:{...unknownConfig},connection:{transport:'none',status:'disconnected',port:null,message:'No device connected',last_seen:null},mode:'simulation',live:null,strokes:[],chart:[],warnings:[],auto:false};}
 reset(){const {connection,config,mode,auto}=this.state;this.state={...this.fresh(),connection,config,mode,auto};this.seen.clear();this.publish(this.state);this.persist(this.state);}
 prepareSource(){this.configured=false;this.state.config={...unknownConfig};this.state.live=null;this.state.chart=[];}
 restore(state:Snapshot){this.state=state;this.state.connection={transport:'none',status:'disconnected',port:null,message:'Saved session restored; connect a device or start simulation',last_seen:null};this.state.auto=false;this.configured=true;this.seen=new Set(this.state.strokes.map(s=>s.device_id+':'+s.boot_id+':'+s.stroke_id));}
 notice(message:string){this.state.warnings=[{message,at:new Date().toISOString()},...this.state.warnings].slice(0,30);this.publish({type:'notice',message});}
 ingest(message:Message){const now=new Date().toISOString();this.state.connection.last_seen=Date.now();
 if(message.type==='config'){this.configured=true;this.state.config=message.config;this.state.mode=message.measurement_mode;this.publish(this.state);this.persist(this.state);}
 if(message.type==='live'){this.state.mode=message.measurement_mode;this.state.live=message;this.state.chart=[...this.state.chart,message].slice(-600);if(this.state.connection.status==='sensor_error'&&message.state!=='ERROR'&&message.capacitor_voltage!==null&&message.current_a!==null){this.state.connection.status='connected';this.publish({type:'connection',connection:this.state.connection});}}
 if(message.type==='warning'||message.type==='sensor_error'){this.notice(message.message);if(message.type==='sensor_error'){this.state.connection.status='sensor_error';this.publish({type:'connection',connection:this.state.connection});}}
 if(message.type==='stroke'){const key=message.device_id+':'+message.boot_id+':'+message.stroke_id;if(this.seen.has(key)){this.notice('Duplicate stroke ignored: '+message.stroke_id);return;}if(this.state.strokes.length>=10000){this.notice('Session has 10,000 strokes. Export and start a new session.');return;}
 this.seen.add(key);let stroke:Stroke=evaluate(message,this.state.config);if(!this.configured){stroke={...stroke,valid:false,result:'INCONCLUSIVE',errors:[...stroke.errors,'Configuration message missing']};}
 stroke.received_at=now;this.state.strokes.push(stroke);this.publish({type:'measurement',message:stroke,received_at:now});this.persist(this.state);return;}
 this.publish({type:'measurement',message,received_at:now});
 }
}
