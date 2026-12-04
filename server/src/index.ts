import {networkInterfaces} from 'node:os';
import http from 'node:http';
import {readFile,writeFile,mkdir,rename} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {WebSocketServer,WebSocket} from 'ws';
import {randomUUID} from 'node:crypto';
import {SerialLink,listPorts} from './serial';
import {z} from 'zod';
import {Session} from './session';
import {Simulator,type Scenario} from '../../simulator/engine';
import {JsonLines,strokesCSV} from '../../shared/io';
import {messageSchema,configurationSchema,strokeSchema,liveSchema,type Snapshot,type ServerEvent} from '../../shared/protocol';
import {summary} from '../../shared/measurement';

const root=fileURLToPath(new URL('../..',import.meta.url));
const port=Number(process.env.PORT??8787);const data=process.env.KINETIC_DATA_DIR??path.join(root,'data');await mkdir(data,{recursive:true});
const allowedOrigins=new Set([`http://127.0.0.1:${port}`,`http://localhost:${port}`,'http://127.0.0.1:5173','http://localhost:5173']);
// Permit same-origin tablet connections at this PC's private IPv4 addresses.
for(const addresses of Object.values(networkInterfaces())) for(const address of addresses??[]) {
 const ip=address.address;const parts=ip.split('.').map(Number);
 if(address.family==='IPv4' && (parts[0]===10 || (parts[0]===192&&parts[1]===168) || (parts[0]===172&&parts[1]>=16&&parts[1]<=31))) {
  allowedOrigins.add(`http://${ip}:${port}`);
 }
}
const wss=new WebSocketServer({noServer:true,maxPayload:8192});
function broadcast(event:ServerEvent){const text=JSON.stringify(event);for(const ws of wss.clients)if(ws.readyState===WebSocket.OPEN&&ws.bufferedAmount<1024*1024)ws.send(text);}
let writeQueue=Promise.resolve();
function persist(state:Snapshot){const json=JSON.stringify({...state,chart:state.chart.slice(-100)});const id=state.session_id;writeQueue=writeQueue.then(async()=>{const tmp=path.join(data,'latest.tmp');await writeFile(tmp,json);await rename(tmp,path.join(data,'latest.json'));await writeFile(path.join(data,`${id}.json`),json);}).catch(e=>console.error('Session save failed:',e.message));}
const session=new Session(broadcast,persist);
// Validate persisted records before returning them to a browser.
try{const raw=JSON.parse(await readFile(path.join(data,'latest.json'),'utf8'));if(typeof raw.session_id==='string'&&Array.isArray(raw.strokes)&&raw.strokes.length<=10000){raw.config=configurationSchema.parse(raw.config);raw.strokes=raw.strokes.map((s:unknown)=>{const p=strokeSchema.parse(s);return{...p,received_at:typeof(s as {received_at?:unknown}).received_at==='string'?(s as {received_at:string}).received_at:undefined};});raw.chart=(raw.chart??[]).map((m:unknown)=>liveSchema.parse(m)).slice(-600);raw.live=raw.live?liveSchema.parse(raw.live):null;session.restore(raw);}}catch{/* first launch or an invalid saved session: start clean */}
let simulator:Simulator|null=null;let serial:SerialLink|null=null;let serialPath:string|null=null;let reconnectTimer:NodeJS.Timeout|undefined;let generation=0;let reconnectDelay=1500;let lastSeen=0;let serialConfigReceived=false;
let wireBootScope=randomUUID().slice(0,8);
const parser=new JsonLines(m=>{lastSeen=Date.now();if(m.type==='connected'){wireBootScope=randomUUID().slice(0,8);session.state.chart=[];}if(m.type==='config')serialConfigReceived=true;session.ingest({...m,boot_id:m.boot_id.slice(0,50)+'-'+wireBootScope});},s=>session.notice(s));
function connection(status:Snapshot['connection']['status'],message:string,transport:Snapshot['connection']['transport'],p:string|null=null){session.state.connection={status,message,transport,port:p,last_seen:lastSeen||null};broadcast({type:'connection',connection:session.state.connection});}
async function disconnect(){generation++;clearTimeout(reconnectTimer);serialPath=null;simulator=null;session.state.auto=false;parser.reset();serialConfigReceived=false;const old=serial;serial=null;if(old){old.removeAllListeners('data');await old.close();}connection('disconnected','Arduino disconnected','none');}
function startSimulation(){simulator=new Simulator(m=>session.ingest(m));simulator.auto=true;session.state.auto=true;lastSeen=Date.now();connection('connected','Synthetic data — no prototype connected','simulator');simulator.announce();broadcast(session.state);}
async function openSerial(p:string,token:number){if(token!==generation)return;connection('connecting','Opening '+p,'serial',p);try{const ports=await listPorts();if(!ports.some(x=>x.path===p))throw Error('Serial port unavailable: '+p);parser.reset();serialConfigReceived=false;const device=new SerialLink(p);serial=device;
 device.on('data',(chunk:Buffer)=>{if(token===generation)parser.feed(chunk.toString('utf8'));});
 device.on('error',e=>{if(token===generation)session.notice('Serial error: '+e.message);});
 device.on('close',()=>{if(token!==generation)return;connection('reconnecting','Device disconnected; retrying '+p,'serial',p);scheduleReconnect(p,token);});
 await device.open();if(token!==generation){await device.close();return;}reconnectDelay=1500;lastSeen=Date.now();connection('connected','USB open; waiting for device configuration','serial',p);
 setTimeout(()=>{if(token===generation&&device.isOpen)device.write('config\n');},1200);
 }catch(e){if(token!==generation)return;connection('reconnecting',(e as Error).message,'serial',p);scheduleReconnect(p,token);}}
function scheduleReconnect(p:string,token:number){clearTimeout(reconnectTimer);reconnectTimer=setTimeout(()=>void openSerial(p,token),reconnectDelay);reconnectDelay=Math.min(10000,reconnectDelay*1.5);}
setInterval(()=>{if(simulator)for(let i=0;i<4;i++)simulator.tick(5);},20);
setInterval(()=>{if(serial?.isOpen&&Date.now()-lastSeen>5000&&session.state.connection.status!=='sensor_error')connection('sensor_error','Lost communication: no valid device messages for 5 seconds','serial',serialPath);},1000);
const command=z.discriminatedUnion('action',[z.object({action:z.literal('simulate'),scenario:z.enum(['pass','fail','sensor_error','negative','partial'])}),z.object({action:z.literal('auto'),enabled:z.boolean()}),z.object({action:z.literal('connect'),port:z.string().min(1).max(200)}),z.object({action:z.literal('disconnect')}),z.object({action:z.literal('simulation')}),z.object({action:z.literal('new_session'),confirmed:z.literal(true)}),z.object({action:z.literal('manual_stroke')}),z.object({action:z.literal('clear_chart')})]);
async function body(req:http.IncomingMessage){let text='';for await(const c of req){text+=c;if(text.length>8192)throw Error('Request too large');}return JSON.parse(text);}
function json(res:http.ServerResponse,status:number,value:unknown){res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(value));}
const server=http.createServer(async(req,res)=>{try{const origin=req.headers.origin;if(origin&&!allowedOrigins.has(origin)){json(res,403,{error:'Only the local dashboard may access this server'});return;}const url=new URL(req.url??'/',`http://127.0.0.1:${port}`);if(req.method==='GET'&&url.pathname==='/api/health'){json(res,200,{ok:true,protocol_version:1});return;}
 if(req.method==='GET'&&url.pathname==='/api/state'){json(res,200,session.state);return;}
 if(req.method==='GET'&&url.pathname==='/api/ports'){try{json(res,200,{ports:await listPorts()});}catch(e){json(res,503,{error:'Serial discovery unavailable: '+(e as Error).message,ports:[]});}return;}
 if(req.method==='GET'&&url.pathname==='/api/export.csv'){res.writeHead(200,{'Content-Type':'text/csv; charset=utf-8','Content-Disposition':'attachment; filename="kinetic-strokes.csv"'});res.end(strokesCSV(session.state.strokes));return;}
 if(req.method==='GET'&&url.pathname==='/api/summary'){json(res,200,{session_id:session.state.session_id,started_at:session.state.started_at,mode:session.state.mode,configuration:session.state.config,...summary(session.state.strokes,session.state.live?.capacitor_energy_mj??null)});return;}
 if(req.method==='POST'&&url.pathname==='/api/command'){
 if(!String(req.headers['content-type']).includes('application/json')){json(res,415,{error:'JSON request required'});return;}
 const parsed=command.safeParse(await body(req));if(!parsed.success){json(res,400,{error:'Invalid command'});return;}const c=parsed.data;
 if(c.action==='connect'){await disconnect();session.reset();session.prepareSource();serialPath=c.port;void openSerial(c.port,generation);}
 if(c.action==='disconnect')await disconnect();
 if(c.action==='simulation'){await disconnect();session.reset();session.prepareSource();startSimulation();}
 if(c.action==='new_session'){if(simulator?.busy){json(res,409,{error:'Wait for the stroke to complete before starting a session'});return;}session.reset();if(serial?.isOpen)serial.write('reset\n');}
 if(c.action==='clear_chart'){session.state.chart=[];broadcast(session.state);}
 if(c.action==='auto'){if(!simulator)throw Error('Automatic demo is only available in simulation');simulator.auto=c.enabled;session.state.auto=c.enabled;broadcast(session.state);}
 if(c.action==='simulate'){if(!simulator)throw Error('Start simulation first');if(!simulator.trigger(c.scenario as Scenario)){json(res,409,{error:'A stroke is already in progress'});return;}}
 if(c.action==='manual_stroke'){if(!serial?.isOpen||!serialConfigReceived)throw Error('Connect a configured Arduino first');serial.write('stroke\n');}
 json(res,200,{ok:true});return;}
 if(req.method!=='GET'){json(res,405,{error:'Method not allowed'});return;}
 const dist=path.join(root,'website','dist');let relative=decodeURIComponent(url.pathname).replace(/^\/+/, '');if(!relative)relative='index.html';const file=path.resolve(dist,relative);if(!file.startsWith(dist+path.sep)){json(res,403,{error:'Invalid path'});return;}
 let content:Buffer;try{content=await readFile(file);}catch{if(path.extname(relative)){json(res,404,{error:'Not found'});return;}content=await readFile(path.join(dist,'index.html'));}
 const ext=path.extname(relative);res.writeHead(200,{'Content-Type':ext==='.js'?'text/javascript':ext==='.css'?'text/css':ext==='.svg'?'image/svg+xml':'text/html','X-Content-Type-Options':'nosniff'});res.end(content);
 }catch(e){json(res,400,{error:(e as Error).message});}});
server.on('upgrade',(req,socket,head)=>{if(req.url!=='/ws'||(req.headers.origin&&!allowedOrigins.has(req.headers.origin))){socket.destroy();return;}wss.handleUpgrade(req,socket,head,ws=>{ws.send(JSON.stringify(session.state));wss.emit('connection',ws,req);});});
server.listen(port,process.env.KINETIC_HOST??'0.0.0.0',()=>{console.log(`Kinetic monitor: http://127.0.0.1:${port}`);if(process.env.MONITOR_AUTO_SIM==='1'||session.state.strokes.length===0)startSimulation();});
async function shutdown(){await disconnect();persist(session.state);await writeQueue;wss.close();server.close(()=>process.exit(0));}
process.on('SIGINT',()=>void shutdown());process.on('SIGTERM',()=>void shutdown());
