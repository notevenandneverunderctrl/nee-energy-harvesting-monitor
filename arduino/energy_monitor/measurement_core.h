#pragma once
#include <stdint.h>
#include <math.h>
namespace Measurement {
inline bool finiteValue(float v){return !isnan(v)&&!isinf(v);}
inline float capacitorMJ(float c,float v){return c>0&&v>=0&&finiteValue(c)&&finiteValue(v)?500.0f*c*v*v:NAN;}
inline float dividerV(int raw,uint8_t bits,float reference,float r1,float r2){
 if(bits==0||bits>16||reference<=0||r1<0||r2<=0||raw<0||raw>(int32_t)((1UL<<bits)-1))return NAN;
 return ((float)raw/((1UL<<bits)-1))*reference*(r1+r2)/r2;
}
struct Integrator {
 float energyMJ=0,peakMW=0,lastMW=0;uint32_t lastUS=0,count=0,maxGapUS=0;bool hasLast=false,invalid=false;
 void reset(){energyMJ=peakMW=lastMW=0;lastUS=count=maxGapUS=0;hasLast=false;invalid=false;}
 void add(uint32_t us,float v,float i,bool valid,uint32_t allowedGapUS){
  if(!valid||!finiteValue(v)||!finiteValue(i)){invalid=true;hasLast=false;return;}
  float p=v*i*1000.0f;if(p>peakMW)peakMW=p;count++;
  if(hasLast){uint32_t dt=us-lastUS; // unsigned subtraction handles micros() rollover
   if(dt==0){invalid=true;return;}if(dt>maxGapUS)maxGapUS=dt;if(dt>allowedGapUS)invalid=true;
   energyMJ+=(lastMW+p)*0.5f*((float)dt/1e6f);
  }lastUS=us;lastMW=p;hasLast=true;
 }
};
enum class Result { Pass, Fail, Inconclusive };
inline float requiredMJ(float mm,float per25){return finiteValue(mm)&&mm>0?per25*mm/25.0f:NAN;}
inline Result evaluate(bool valid,bool travelMeasured,float mm,float minMM,float maxMM,float energy,float required){
 if(!valid||!travelMeasured||!finiteValue(mm)||mm<minMM||mm>maxMM||!finiteValue(energy)||!finiteValue(required))return Result::Inconclusive;
 return energy>=required?Result::Pass:Result::Fail;
}
}
