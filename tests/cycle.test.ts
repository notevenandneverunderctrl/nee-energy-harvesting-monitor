import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Simulator} from '../simulator/engine';
import {messageSchema,type Message} from '../shared/protocol';
import {Session} from '../server/src/session';
test('cycle estimates survive validation and session updates without inventing stroke records',()=>{
 const messages:Message[]=[];const sim=new Simulator(m=>messages.push(m));sim.announce();sim.tick(250);
 const live=messages.find(m=>m.type==='live');assert.ok(live);
 const session=new Session(()=>{});
 for(const energy of [null,70,-2]) {
  const parsed=messageSchema.parse({...live,measurement_mode:'real',cycle_count:energy===null?0:1,cycle_energy_mj:energy,cycle_duration_s:energy===null?null:2});
  session.ingest(parsed);assert.equal(session.state.live?.cycle_energy_mj,energy);
  assert.equal(session.state.strokes.length,0);
 }
 assert.equal(messageSchema.safeParse({...live,cycle_count:-1}).success,false);
});
