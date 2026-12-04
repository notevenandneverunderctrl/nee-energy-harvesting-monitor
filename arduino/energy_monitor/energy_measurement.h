#pragma once
#include <Arduino.h>
#include "config.h"
#include "measurement_core.h"
struct ElectricalReading{uint32_t us=0;float voltage=NAN,current=NAN,capacitorV=NAN;bool powerValid=false,capacitorValid=false;};
class ElectricalSensor{public:virtual ~ElectricalSensor(){};virtual bool begin()=0;virtual ElectricalReading read(uint32_t nowUS)=0;};
class SimulationElectrical : public ElectricalSensor {
 float capV=2,lastPower=0;uint32_t previousUS=0;bool initialized=false;
public:bool begin() override{return true;}
 ElectricalReading read(uint32_t us) override{
  ElectricalReading r;r.us=us;uint32_t phase=millis()%3000;float f=(phase-1000)/500.0f;
  bool active=phase>=1000&&phase<=1500;float peak=((millis()/3000)%4==2)?96:208;
  float p=active?peak*sinf(PI*f)*sinf(PI*f):0;float dt=initialized?(uint32_t)(us-previousUS)/1e6f:0;
  if(initialized&&dt>0){float e=Measurement::capacitorMJ(.01f,capV);if(active||lastPower>0)e+=(lastPower+p)*.5f*dt*.85f;else{capV=2+(capV-2)*expf(-dt/.5f);e=Measurement::capacitorMJ(.01f,capV);}capV=sqrtf(fmaxf(0,2*e/1000/.01f));}
  initialized=true;previousUS=us;lastPower=p;r.capacitorV=capV;r.voltage=capV+.5f;r.current=p/1000/r.voltage;r.powerValid=r.capacitorValid=true;return r;
 }
};
class ConditionedAnalogElectrical : public ElectricalSensor {
public:bool begin() override{return Config::ADC_BITS>0&&Config::ADC_BITS<=16&&Config::ADC_REFERENCE_V>0&&Config::MAX_CONDITIONED_INPUT_V>0&&Config::CAP_VOLTAGE_PIN>=0&&Config::DELIVERED_VOLTAGE_PIN>=0&&Config::CURRENT_PIN>=0&&Config::VOLTAGE_DIVIDER_R1>=0&&Config::VOLTAGE_DIVIDER_R2>0&&Config::CAP_DIVIDER_R1>=0&&Config::CAP_DIVIDER_R2>0&&Config::CURRENT_AMPS_PER_VOLT>0&&Config::CURRENT_ZERO_V>=0&&Config::MAX_CONDITIONED_INPUT_V<=Config::ADC_REFERENCE_V&&Config::CAPACITOR_CAPACITANCE_UF>0&&Config::CAPACITOR_VOLTAGE_RATING>0&&Config::MEASUREMENT_POINT==Config::Boundary::AfterRectifier;}
 ElectricalReading read(uint32_t us) override{
  ElectricalReading r;r.us=us;uint32_t before=micros();int cv=analogRead(Config::CAP_VOLTAGE_PIN);int vv=analogRead(Config::DELIVERED_VOLTAGE_PIN);int ii=analogRead(Config::CURRENT_PIN);uint32_t after=micros();r.us=before+(uint32_t)(after-before)/2;
  int32_t maxCode=(1UL<<Config::ADC_BITS)-1;r.capacitorV=Measurement::dividerV(cv,Config::ADC_BITS,Config::ADC_REFERENCE_V,Config::CAP_DIVIDER_R1,Config::CAP_DIVIDER_R2);r.voltage=Measurement::dividerV(vv,Config::ADC_BITS,Config::ADC_REFERENCE_V,Config::VOLTAGE_DIVIDER_R1,Config::VOLTAGE_DIVIDER_R2);
  float iv=(float)ii/maxCode*Config::ADC_REFERENCE_V;r.current=(iv-Config::CURRENT_ZERO_V)*Config::CURRENT_AMPS_PER_VOLT;
  r.capacitorValid=cv>0&&cv<maxCode&&Measurement::finiteValue(r.capacitorV)&&r.capacitorV<=Config::CAPACITOR_VOLTAGE_RATING;
  r.powerValid=vv>0&&vv<maxCode&&ii>0&&ii<maxCode&&(after-before)<=Config::MAX_CHANNEL_SKEW_US&&Measurement::finiteValue(r.current)&&((float)vv/maxCode*Config::ADC_REFERENCE_V)<=Config::MAX_CONDITIONED_INPUT_V&&iv<=Config::MAX_CONDITIONED_INPUT_V;
  return r;
 }
};
class UnverifiedElectricalAdapter : public ElectricalSensor{public:bool begin() override{return false;}ElectricalReading read(uint32_t us) override{ElectricalReading r;r.us=us;return r;}};
