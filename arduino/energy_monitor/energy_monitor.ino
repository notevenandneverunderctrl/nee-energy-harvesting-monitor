/* GNG1103 | Naroch Technologies energy-harvesting measurement bench
 * Default: SIMULATION ONLY. No confirmed pin assignments or wiring.
 * Open config.h for the real-hardware checklist. See ../../docs/.
 * USB powers the Arduino; the harvester is NOT assumed to power this board.
 */
#include "config.h"
#include "motion_sensor.h"
#include "energy_measurement.h"
#include "serial_protocol.h"

SimulationMotion demoMotion;
SimulationElectrical demoElectrical;
EndpointMotion endpointMotion;
HallPulseMotion hallMotion;
ManualMotion manualMotion;
UnverifiedToFDriver tofMotion;
UnverifiedUltrasonicDriver ultrasonicMotion;
ConditionedAnalogElectrical analogElectrical;
UnverifiedElectricalAdapter externalElectrical;
MotionSensor* motion=nullptr;
ElectricalSensor* electrical=nullptr;
StrokeRecord stroke;
enum class State {Idle,InProgress,Settling,Error};
State state=State::Idle;
bool initialized=false;
uint32_t lastSampleUS=0,lastLiveMS=0,lastHeartbeatMS=0;
char commandBuffer[32];uint8_t commandLength=0;bool discardCommand=false;

void finishStroke(const ElectricalReading& e,uint32_t now){
 stroke.finalV=e.capacitorValid?e.capacitorV:NAN;stroke.finishMS=now;
 if(!e.capacitorValid)stroke.valid=false;
 Protocol::stroke(stroke);state=State::Idle;
}
void beginStroke(const ElectricalReading& e,const MotionReading& m,uint32_t now){
 uint32_t id=stroke.id+1;stroke=StrokeRecord();stroke.id=id;stroke.startMS=m.startMS?m.startMS:now;stroke.endMS=now;
 stroke.initialV=e.capacitorValid?e.capacitorV:NAN;stroke.valid=e.capacitorValid;
 stroke.direction=m.direction;stroke.source=m.source;stroke.displacement=m.displacementMM;
 stroke.integral.add(e.us,e.voltage,e.current,e.powerValid,Config::MAX_SAMPLE_GAP_US);
 state=State::InProgress;Protocol::started(stroke.id,m.direction);
}
void readCommands(uint32_t now){
 while(Serial.available()){
  char c=Serial.read();if(c=='\r')continue;
  if(c=='\n'){commandBuffer[commandLength]=0;
   if(!discardCommand){if(strcmp(commandBuffer,"config")==0){Protocol::config();Protocol::calibration();}
    else if(strcmp(commandBuffer,"stroke")==0){if(!initialized||!motion->trigger(now))Protocol::warning(F("TRIGGER_UNAVAILABLE"),F("Manual trigger is unavailable or a stroke is active"));}}
   commandLength=0;discardCommand=false;
  }else if(!discardCommand){if(commandLength<sizeof(commandBuffer)-1)commandBuffer[commandLength++]=c;else{commandLength=0;discardCommand=true;}}
 }
}
void setup(){
 Serial.begin(Config::SERIAL_BAUD_RATE);
 if(Config::SIMULATION_MODE){motion=&demoMotion;electrical=&demoElectrical;}
 else{
  switch(Config::MOTION_SENSOR_TYPE){case Config::MotionType::LimitSwitches:motion=&endpointMotion;break;case Config::MotionType::HallPulse:motion=&hallMotion;break;case Config::MotionType::Manual:motion=&manualMotion;break;case Config::MotionType::PositionAdapter:motion=&tofMotion;break;case Config::MotionType::UltrasonicAdapter:motion=&ultrasonicMotion;break;default:motion=&tofMotion;}
  electrical=Config::ELECTRICAL_SENSOR_TYPE==Config::ElectricalType::ConditionedAnalog?(ElectricalSensor*)&analogElectrical:(ElectricalSensor*)&externalElectrical;
 }
 Protocol::connected();Protocol::config();Protocol::calibration();
 initialized=motion->begin()&&electrical->begin();
 if(!initialized){state=State::Error;Protocol::error(F("HARDWARE_UNCONFIGURED"),F("Board, sensors, pin assignments, capacitor and protected voltage range must be confirmed in config.h"));}
 lastSampleUS=micros();
}
void loop(){
 uint32_t now=millis();readCommands(now);
 if(now-lastHeartbeatMS>=1000&&state!=State::InProgress&&state!=State::Settling){lastHeartbeatMS=now;Protocol::heartbeat();}
 if(!initialized)return;
 uint32_t us=micros();if((uint32_t)(us-lastSampleUS)<Config::SAMPLE_INTERVAL_US)return;lastSampleUS=us;
 ElectricalReading e=electrical->read(us);MotionReading m=motion->update(now);
 bool active=state==State::InProgress||state==State::Settling;
 if(active){stroke.integral.add(e.us,e.voltage,e.current,e.powerValid,Config::MAX_SAMPLE_GAP_US);if(!e.capacitorValid)stroke.valid=false;if(!m.valid)stroke.motionError=true;
  if(Measurement::finiteValue(m.displacementMM))stroke.displacement=m.displacementMM;
  if(m.source!=TravelSource::Unknown)stroke.source=m.source;
  if(m.ended&&state==State::InProgress){stroke.endMS=m.endMS;state=State::Settling;}
  if(now-stroke.startMS>Config::STROKE_TIMEOUT_MS){stroke.timedOut=true;stroke.endMS=now;finishStroke(e,now);}
  else if(state==State::Settling&&(now-stroke.endMS>=Config::SETTLING_MS||m.started))finishStroke(e,now);
 }
 if(m.started&&state==State::Idle)beginStroke(e,m,now);
 active=state==State::InProgress||state==State::Settling;
 // On small-UART boards, long JSON writes can block sampling. During real
 // capture, protect integration and send its result immediately afterwards.
 // The separate desktop simulator supplies continuous in-stroke animation.
 if(now-lastLiveMS>=Config::LIVE_INTERVAL_MS&&!active){
  lastLiveMS=now;Protocol::live(e,m,stroke,state==State::InProgress?F("STROKE_IN_PROGRESS"):state==State::Settling?F("SETTLING"):F("IDLE"),active);
 }
}
