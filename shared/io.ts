import {messageSchema,type Message,type Stroke} from './protocol';
export class JsonLines {
 private buffer='';discarding=false;constructor(private onMessage:(m:Message)=>void,private onError:(s:string)=>void,private maxLine=8192){}
 feed(chunk:string){for(const char of chunk){if(char==='\n'){if(!this.discarding&&this.buffer.trim())this.parse(this.buffer);this.buffer='';this.discarding=false;}else if(!this.discarding){this.buffer+=char;if(this.buffer.length>this.maxLine){this.onError('Serial line exceeds 8192 bytes');this.buffer='';this.discarding=true;}}}}
 private parse(line:string){try{const parsed=messageSchema.safeParse(JSON.parse(line));if(!parsed.success){this.onError('Invalid protocol message: '+parsed.error.issues[0]?.path.join('.'));return;}this.onMessage(parsed.data);}catch{this.onError('Malformed serial JSON line ignored');}}
 reset(){this.buffer='';this.discarding=false;}
}
export const columns=['received_at','device_id','boot_id','measurement_mode','stroke_id','direction','displacement_mm','displacement_source','duration_s','window_duration_s','delivered_energy_mj','generator_energy_mj','stored_energy_delta_mj','capacitor_voltage_initial','capacitor_voltage_final','capacitor_energy_initial_mj','capacitor_energy_final_mj','peak_power_mw','average_power_mw','efficiency_pct','efficiency_reason','required_energy_mj','achievement_pct','result','evaluation_provisional','valid','sample_count','max_sample_gap_ms','errors'] as const;
export function csvCell(v:unknown):string{let s=v===null||v===undefined?'':Array.isArray(v)?v.join('; '):String(v);if(/^[=+@\t\r]/.test(s)||(/^\-/.test(s)&&!Number.isFinite(Number(s))))s="'"+s;return '"'+s.replaceAll('"','""')+'"';}
export function strokesCSV(rows:Stroke[]){return '\uFEFF'+columns.join(',')+'\r\n'+rows.map(r=>columns.map(c=>csvCell(r[c])).join(',')).join('\r\n');}
