import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp,rm} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {WebSocket} from 'ws';
import {once} from 'node:events';
const sleep=(ms:number)=>new Promise(r=>setTimeout(r,ms));
test('local server, simulation, exports, confirmation, origins and WebSocket reconnect',{timeout:30000},async()=>{
 const data=await mkdtemp(path.join(os.tmpdir(),'kinetic-tests-'));const proc=spawn(process.execPath,['--import','tsx','server/src/index.ts'],{env:{...process.env,PORT:'18787',KINETIC_DATA_DIR:data},stdio:'pipe',windowsHide:true});let log='';proc.stdout.on('data',c=>log+=c);proc.stderr.on('data',c=>log+=c);
 const origin='http://127.0.0.1:18787';const post=(v:unknown)=>fetch(origin+'/api/command',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(v)});
 try{let ready=false;for(let i=0;i<100;i++){try{if((await fetch(origin+'/api/health')).ok){ready=true;break;}}catch{}await sleep(100);}assert.ok(ready,log);
 const ports=await fetch(origin+'/api/ports');assert.ok([200,503].includes(ports.status));assert.ok(Array.isArray((await ports.json() as {ports:unknown[]}).ports));
 assert.equal((await fetch(origin+'/api/state',{headers:{Origin:'http://untrusted.example'}})).status,403);
 assert.equal((await post({action:'new_session'})).status,400);
 await post({action:'auto',enabled:false});await post({action:'simulate',scenario:'pass'});await sleep(900);
 const state=await(await fetch(origin+'/api/state')).json() as {strokes:{result:string}[]};assert.equal(state.strokes[0].result,'PASS');
 const csv=await(await fetch(origin+'/api/export.csv')).text();assert.ok(csv.includes('stored_energy_delta_mj'));assert.ok(csv.includes('PASS'));
 const ws=new WebSocket(origin.replace('http','ws')+'/ws');const [message]=await once(ws,'message');const snapshot=JSON.parse(String(message));assert.equal(snapshot.type,'snapshot');assert.equal(snapshot.strokes.length,state.strokes.length);ws.close();
 const ws2=new WebSocket(origin.replace('http','ws')+'/ws');const [again]=await once(ws2,'message');assert.equal(JSON.parse(String(again)).strokes.length,state.strokes.length);ws2.close();
 const summary=await(await fetch(origin+'/api/summary')).json() as {current_capacitor_mj:number};assert.ok(summary.current_capacitor_mj>0);
 assert.equal((await post({action:'new_session',confirmed:true})).status,200);
 const reset=await(await fetch(origin+'/api/state')).json() as {strokes:unknown[]};assert.equal(reset.strokes.length,0);
 }finally{proc.kill();await once(proc,'exit');await rm(data,{recursive:true,force:true});}
});
