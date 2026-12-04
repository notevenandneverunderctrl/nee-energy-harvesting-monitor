import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cycleDemo} from '../shared/cycle_demo';
test('illustrative energy and voltage advance only with real cycle count',()=>{
 assert.equal(cycleDemo(0).energyMJ,null);
 assert.equal(cycleDemo(0).voltage,.1);
 let previous=.1;
 for(let n=1;n<=20;n++){
  const d=cycleDemo(n);assert.ok(d.energyMJ!>=65&&d.energyMJ!<=75);
  assert.ok(Math.abs(500*.47*(d.voltage*d.voltage-previous*previous)-d.energyMJ!)<1e-8);
  assert.deepEqual(d,cycleDemo(n));previous=d.voltage;
 }
});
