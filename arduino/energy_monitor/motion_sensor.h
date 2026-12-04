#pragma once
#include <Arduino.h>
#include "config.h"
#include "measurement_core.h"
enum class Direction {Unknown,Extension,Retraction};
enum class TravelSource {Unknown,Measured,FixedEndpoint,Assumed,Simulated};
struct MotionReading {
 bool started=false,ended=false,valid=true,continuous=false;float positionMM=NAN,displacementMM=NAN;
 uint32_t startMS=0,endMS=0;Direction direction=Direction::Unknown;TravelSource source=TravelSource::Unknown;int8_t endpoint=-1;
};
class MotionSensor {
public:virtual ~MotionSensor(){};virtual bool begin()=0;virtual MotionReading update(uint32_t nowMS)=0;virtual bool trigger(uint32_t){return false;}
};
class SimulationMotion : public MotionSensor {
 bool previous=false;uint32_t startedAt=0;float initial=0;
public:bool begin() override{return true;}
 MotionReading update(uint32_t now) override{
  MotionReading r;uint32_t phase=now%Config::Demo::CYCLE_MS;bool moving=phase>=1000&&phase<1500;bool extension=((now/3000)%2)==0;
  float f=phase<1000?0:phase>=1500?1:(phase-1000)/500.0f;
  r.positionMM=(extension?(1-cosf(PI*f))*.5f:(1+cosf(PI*f))*.5f)*25;
  r.continuous=true;r.source=TravelSource::Simulated;r.direction=extension?Direction::Extension:Direction::Retraction;
  if(moving&&!previous){r.started=true;startedAt=now;initial=extension?0:25;}
  if(!moving&&previous){r.ended=true;r.endMS=now;}
  r.startMS=startedAt;r.displacementMM=fabsf(r.positionMM-initial);previous=moving;return r;
 }
};
/** Feed a calibrated ToF/ultrasonic/other position driver through this interface.
 * Sensor vendor code belongs only in readPositionMM(). No driver is claimed verified.
 * Never use pulseIn() in the sampling loop: implement ultrasonic echo timing asynchronously.
 */
class PositionMotion : public MotionSensor {
 bool initialized=false,active=false;float anchor=0,extreme=0,start=0;int8_t sign=0;uint32_t startAt=0,lastAdvance=0;
protected:virtual bool initializeHardware(){return false;}virtual bool readPositionMM(float&){return false;}
public:bool begin() override{return initializeHardware();}
 MotionReading update(uint32_t now) override{
  MotionReading r;float p;if(!readPositionMM(p)||!Measurement::finiteValue(p)){r.valid=false;return r;}
  r.continuous=true;r.positionMM=p;r.source=TravelSource::Measured;
  if(!initialized){anchor=p;initialized=true;return r;}
  if(!active&&fabsf(p-anchor)>=Config::MOTION_START_MM){active=true;sign=p>anchor?1:-1;start=anchor;extreme=p;startAt=lastAdvance=now;r.started=true;}
  if(active){float advance=(p-extreme)*sign;if(advance>0){extreme=p;lastAdvance=now;}
   if(advance < -Config::MOTION_REVERSAL_MM||now-lastAdvance>=Config::MOTION_STOP_MS){r.ended=true;r.endMS=now;active=false;anchor=extreme;}
  }r.startMS=startAt;r.displacementMM=fabsf(extreme-start);r.direction=sign>0?Direction::Extension:sign<0?Direction::Retraction:Direction::Unknown;return r;
 }
};
class UnverifiedToFDriver : public PositionMotion {}; // implement vendor-specific driver AFTER sensor confirmation
class UnverifiedUltrasonicDriver : public PositionMotion {}; // asynchronous echo capture required
class DebouncedInput {
 int pin;bool candidate=false,stable=false;uint32_t changed=0;
public:explicit DebouncedInput(int p):pin(p){}bool begin(){if(pin<0)return false;pinMode(pin,INPUT_PULLUP);candidate=stable=read();return true;}
 bool read(){return Config::SWITCH_ACTIVE_LOW?digitalRead(pin)==LOW:digitalRead(pin)==HIGH;}
 bool update(uint32_t now){bool v=read();if(v!=candidate){candidate=v;changed=now;}if(now-changed>=Config::DEBOUNCE_MS)stable=candidate;return stable;}
};
class EndpointMotion : public MotionSensor {
 DebouncedInput retracted{Config::RETRACTED_SWITCH_PIN},extended{Config::EXTENDED_SWITCH_PIN};int8_t previous=-1,origin=-1;bool moving=false;uint32_t began=0;
public:bool begin() override{return retracted.begin()&&extended.begin();}
 MotionReading update(uint32_t now) override{
  MotionReading r;bool a=retracted.update(now),b=extended.update(now);if(a&&b){r.valid=false;return r;}
  int8_t endpoint=a?0:b?1:-1;r.endpoint=endpoint;
  if(!moving&&previous>=0&&endpoint<0){moving=true;origin=previous;began=now;r.started=true;}
  if(moving&&endpoint>=0){r.ended=true;r.endMS=now;moving=false;if(endpoint!=origin&&Config::KNOWN_ENDPOINT_SEPARATION_MM>0){r.displacementMM=Config::KNOWN_ENDPOINT_SEPARATION_MM;r.source=TravelSource::FixedEndpoint;}}
  r.startMS=began;r.direction=origin==0?Direction::Extension:origin==1?Direction::Retraction:Direction::Unknown;previous=endpoint;return r;
 }
};
class ManualMotion : public MotionSensor {
 bool moving=false,pending=false;uint32_t began=0;
public:bool begin() override{return true;}bool trigger(uint32_t now) override{if(moving||pending)return false;began=now;pending=true;return true;}
 MotionReading update(uint32_t now) override{MotionReading r;r.source=TravelSource::Assumed;r.displacementMM=Config::ASSUMED_MANUAL_TRAVEL_MM;r.startMS=began;if(pending){r.started=true;moving=true;pending=false;}if(moving&&now-began>=Config::MANUAL_WINDOW_MS){r.ended=true;r.endMS=now;moving=false;}return r;}
};
class HallPulseMotion : public ManualMotion {
 DebouncedInput input{Config::HALL_PIN};bool previous=false;
public:bool begin() override{return input.begin();}MotionReading update(uint32_t now) override{bool v=input.update(now);if(v&&!previous)trigger(now);previous=v;MotionReading r=ManualMotion::update(now);r.source=TravelSource::Unknown;r.displacementMM=NAN;return r;}
};
