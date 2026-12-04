import {useEffect,useRef,useState} from 'react';
import {messageSchema,type Snapshot,type ServerEvent,type Stroke} from '../../../shared/protocol';
export function useMonitor(){const [state,setState]=useState<Snapshot|null>(null);const [online,setOnline]=useState(false);const [notice,setNotice]=useState('');const socket=useRef<WebSocket|null>(null);
 useEffect(()=>{let stopped=false;let retry:ReturnType<typeof setTimeout>;let attempt=0;
 function connect(){if(stopped)return;const ws=new WebSocket(`${location.protocol==='https:'?'wss':'ws'}://${location.host}/ws`);socket.current=ws;
 ws.onopen=()=>{attempt=0;setOnline(true);};
 ws.onmessage=e=>{try{const event=JSON.parse(e.data) as ServerEvent;if(event.type==='snapshot'){if(!Array.isArray(event.strokes)||!Array.isArray(event.chart))return;setState(event);return;}if(event.type==='notice'){setNotice(event.message);return;}if(event.type==='connection'){setState(s=>s?{...s,connection:event.connection}:s);return;}if(event.type==='measurement'){const checked=messageSchema.safeParse(event.message);if(!checked.success){setNotice('Invalid measurement ignored');return;}const m=checked.data;setState(s=>{if(!s)return s;const connection={...s.connection,last_seen:Date.now()};if(m.type==='live')return{...s,connection,live:m,mode:m.measurement_mode,chart:[...s.chart,m].slice(-600)};if(m.type==='stroke'){const stroke={...m,received_at:event.received_at} as Stroke;const key=(x:Stroke)=>`${x.device_id}:${x.boot_id}:${x.stroke_id}`;return s.strokes.some(x=>key(x)===key(stroke))?s:{...s,connection,strokes:[...s.strokes,stroke]};}if(m.type==='config')return{...s,connection,config:m.config,mode:m.measurement_mode};return{...s,connection};});}}
 catch{setNotice('Malformed update ignored');}};
 ws.onclose=()=>{setOnline(false);if(!stopped)retry=setTimeout(connect,Math.min(10000,750*2**attempt++));};ws.onerror=()=>ws.close();}
 connect();return()=>{stopped=true;clearTimeout(retry);socket.current?.close();};},[]);
 return{state,online,notice,setNotice};
}
