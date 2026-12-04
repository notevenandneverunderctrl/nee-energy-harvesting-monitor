#include "../arduino/energy_monitor/measurement_core.h"
#include <assert.h>
#include <stdio.h>
using namespace Measurement;
int main(){
 assert(fabsf(capacitorMJ(.01f,2)-20)<.001f);
 assert(fabsf(capacitorMJ(.01f,1)-capacitorMJ(.01f,2)+15)<.001f);
 assert(fabsf(dividerV(4095,12,2.5f,30000,10000)-10)<.001f);
 assert(isnan(dividerV(4096,12,2.5f,1,1)));
 Integrator p;p.add(0,2,.1f,true,500000);p.add(100000,2,.2f,true,500000);p.add(400000,2,.3f,true,500000);assert(fabsf(p.energyMJ-180)<.01f);
 Integrator rollover;rollover.add(0xfffffff0,1,1,true,1000);rollover.add(0x10,1,1,true,1000);assert(fabsf(rollover.energyMJ-.032f)<.0001f);
 assert(requiredMJ(50,35)==70);
 assert(evaluate(true,false,25,25,50,100,35)==Result::Inconclusive);
 assert(evaluate(true,true,25,25,50,34,35)==Result::Fail);
 assert(evaluate(true,true,25,25,50,35,35)==Result::Pass);
 puts("Firmware math golden cases and micros rollover: PASS");
}
