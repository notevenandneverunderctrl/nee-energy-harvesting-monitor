import {EventEmitter} from 'node:events';
import {spawn,type ChildProcessWithoutNullStreams} from 'node:child_process';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {existsSync} from 'node:fs';
const root=fileURLToPath(new URL('../..',import.meta.url));
const python=process.env.KINETIC_PYTHON??path.join(root,'.venv','Scripts','python.exe');
const helper=path.join(root,'server','serial_helper.py');
type Port={path:string;manufacturer?:string};
let Native:typeof import('serialport').SerialPort|undefined;
try{Native=(await import('serialport')).SerialPort;}catch{console.log('Using Python serial transport (native module unavailable).');}
export async function listPorts():Promise<Port[]>{if(Native){try{return await Native.list();}catch{/* use supported fallback */}}if(!existsSync(python))throw Error('Serial support unavailable. Run setup.bat to install the Python fallback.');return new Promise((resolve,reject)=>{const p=spawn(python,[helper,'--list'],{windowsHide:true});let text='',error='';p.stdout.on('data',c=>text+=c);p.stderr.on('data',c=>error+=c);p.on('error',reject);p.on('close',code=>{if(code!==0)reject(Error(error||'Serial port discovery failed'));else try{resolve(JSON.parse(text));}catch{reject(Error('Invalid port discovery response'));}});});}
export class SerialLink extends EventEmitter {
 isOpen=false;private child:ChildProcessWithoutNullStreams|null=null;private native:import('serialport').SerialPort|null=null;private intentional=false;
 constructor(public portPath:string){super();}
 async open(){if(Native){try{const p=new Native({path:this.portPath,baudRate:Number(process.env.KINETIC_BAUD ?? 38400),autoOpen:false});this.native=p;p.on('data',c=>this.emit('data',c));p.on('error',e=>this.emit('error',e));p.on('close',()=>{this.isOpen=false;this.emit('close');});await new Promise<void>((resolve,reject)=>p.open(e=>e?reject(e):resolve()));this.isOpen=true;return;}catch(e){if(!existsSync(python))throw e;this.native=null;}}
 if(!existsSync(python))throw Error('Python serial runtime missing. Run setup.bat.');
 await new Promise<void>((resolve,reject)=>{const p=spawn(python,[helper,this.portPath],{windowsHide:true});this.child=p;let buffer='',opened=false;p.on('error',reject);p.stderr.on('data',c=>{this.emit('error',Error(String(c)));});p.stdout.on('data',(c:Buffer)=>{buffer+=c.toString();let i;while((i=buffer.indexOf('\n'))>=0){const line=buffer.slice(0,i);buffer=buffer.slice(i+1);try{const m=JSON.parse(line);if(m.event==='open'){opened=true;this.isOpen=true;resolve();}if(m.event==='data')this.emit('data',Buffer.from(m.data));if(m.event==='error')this.emit('error',Error(m.message));}catch{/* incomplete helper line is not device data */}}});p.on('close',()=>{this.isOpen=false;if(!opened)reject(Error('Unable to open serial port'));if(!this.intentional)this.emit('close');});});
 }
 write(text:string){if(this.native?.isOpen)this.native.write(text);else if(this.isOpen)this.child?.stdin.write(text);}
 async close(){this.intentional=true;this.isOpen=false;if(this.native){await new Promise<void>(resolve=>this.native!.isOpen?this.native!.close(()=>resolve()):resolve());this.native=null;}if(this.child){this.child.kill();this.child=null;}}
}
