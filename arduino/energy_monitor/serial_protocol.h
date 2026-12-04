#pragma once
#include <Arduino.h>
#include "config.h"
#include "motion_sensor.h"
#include "energy_measurement.h"
struct StrokeRecord {
 uint32_t id=0,startMS=0,endMS=0,finishMS=0;Direction direction=Direction::Unknown;TravelSource source=TravelSource::Unknown;
 float displacement=NAN,initialV=NAN,finalV=NAN;Measurement::Integrator integral;
 bool valid=true,timedOut=false,motionError=false;
};
namespace Protocol {
inline const __FlashStringHelper* direction(Direction d){return d==Direction::Extension?F("extension"):d==Direction::Retraction?F("retraction"):F("unknown");}
inline const __FlashStringHelper* source(TravelSource s){switch(s){case TravelSource::Measured:return F("measured");case TravelSource::FixedEndpoint:return F("fixed_endpoint");case TravelSource::Assumed:return F("assumed");case TravelSource::Simulated:return F("simulated");default:return F("unknown");}}
inline void number(float v){if(Measurement::finiteValue(v))Serial.print(v,6);else Serial.print(F("null"));}
inline void field(const __FlashStringHelper* key,float v){Serial.print(F(",\""));Serial.print(key);Serial.print(F("\":"));number(v);}
inline void text(const __FlashStringHelper* key,const __FlashStringHelper* value){Serial.print(F(",\""));Serial.print(key);Serial.print(F("\":\""));Serial.print(value);Serial.print('"');}
inline void boolean(const __FlashStringHelper* key,bool v){Serial.print(F(",\""));Serial.print(key);Serial.print(F("\":"));Serial.print(v?F("true"):F("false"));}
inline void base(const __FlashStringHelper* type){Serial.print(F("{\"protocol_version\":1,\"device_id\":\"kinetic-arduino\",\"boot_id\":\"firmware-1\",\"t_ms\":"));Serial.print(millis());Serial.print(F(",\"measurement_mode\":\""));Serial.print(Config::SIMULATION_MODE?F("simulation"):F("real"));Serial.print(F("\",\"type\":\""));Serial.print(type);Serial.print('"');}
inline void end(){Serial.println('}');}
inline void error(const __FlashStringHelper* code,const __FlashStringHelper* message){base(F("sensor_error"));text(F("code"),code);text(F("message"),message);end();}
inline void warning(const __FlashStringHelper* code,const __FlashStringHelper* message){base(F("warning"));text(F("code"),code);text(F("message"),message);end();}
inline void connected(){base(F("connected"));text(F("firmware"),F("kinetic-monitor/1.0.0"));end();}
inline void heartbeat(){base(F("heartbeat"));end();}
inline void config(){
 base(F("config"));Serial.print(F(",\"config\":{\"board\":\""));Serial.print(Config::SIMULATION_MODE?"SIMULATED - board unconfirmed":Config::ARDUINO_BOARD);Serial.print(F("\",\"motion_sensor\":\""));Serial.print(Config::SIMULATION_MODE?"Synthetic position driver":Config::MOTION_SENSOR_MODEL);Serial.print('"');
 field(F("capacitor_capacitance_f"),Config::capacitanceF()>0?Config::capacitanceF():NAN);field(F("capacitor_voltage_rating"),Config::capacitorRating()>0?Config::capacitorRating():NAN);
 text(F("measurement_point"),Config::SIMULATION_MODE||Config::MEASUREMENT_POINT==Config::Boundary::AfterRectifier?F("after_rectifier"):Config::MEASUREMENT_POINT==Config::Boundary::ConditionedGenerator?F("conditioned_generator"):F("unconfirmed"));
 text(F("acceptance_metric"),Config::PASS_FAIL_METRIC==Config::Acceptance::Stored?F("stored"):Config::PASS_FAIL_METRIC==Config::Acceptance::Delivered?F("delivered"):F("generator"));
 boolean(F("requirement_confirmed"),Config::REQUIREMENT_BOUNDARY_CONFIRMED);boolean(F("scaling_confirmed"),Config::LINEAR_SCALING_CONFIRMED);
 field(F("energy_per_25mm_mj"),Config::REQUIRED_ENERGY_MJ_PER_25MM);field(F("min_stroke_mm"),Config::MIN_STROKE_MM);field(F("max_stroke_mm"),Config::MAX_STROKE_MM);
 field(F("sample_interval_ms"),Config::SAMPLE_INTERVAL_US/1000.0f);field(F("max_sample_gap_ms"),Config::MAX_SAMPLE_GAP_US/1000.0f);
 boolean(F("bandwidth_verified"),Config::SIMULATION_MODE||Config::SENSOR_BANDWIDTH_VERIFIED);boolean(F("boundary_compatible"),Config::SIMULATION_MODE||Config::EFFICIENCY_BOUNDARIES_COMPATIBLE);boolean(F("calibration_verified"),Config::SIMULATION_MODE||Config::CALIBRATION_VERIFIED);
 Serial.print(F(",\"notes\":[\"Hardware wiring and acceptance boundary require confirmation.\"]}"));end();
}
inline void calibration(){base(F("calibration"));boolean(F("verified"),!Config::SIMULATION_MODE&&Config::CALIBRATION_VERIFIED);text(F("message"),Config::SIMULATION_MODE?F("Synthetic example readings, not a hardware calibration"):F("Verify capacitance, ADC reference, divider, current offset and pulse response before use"));end();}
inline void started(uint32_t id,Direction d){base(F("stroke_started"));field(F("stroke_id"),id);text(F("direction"),direction(d));end();}
inline void live(const ElectricalReading& e,const MotionReading& m,const StrokeRecord& s,const __FlashStringHelper* state,bool active){
 base(F("live"));text(F("state"),state);field(F("position_mm"),m.continuous?m.positionMM:NAN);text(F("position_source"),m.continuous?(Config::SIMULATION_MODE?F("simulated"):F("measured")):m.endpoint>=0?F("endpoint"):F("unknown"));
 text(F("endpoint"),m.endpoint==0?F("retracted"):m.endpoint==1?F("extended"):F("unknown"));text(F("direction"),direction(m.direction));
 field(F("capacitor_voltage"),e.capacitorValid?e.capacitorV:NAN);field(F("capacitor_energy_mj"),e.capacitorValid?Measurement::capacitorMJ(Config::capacitanceF(),e.capacitorV):NAN);
 field(F("voltage_v"),e.powerValid?e.voltage:NAN);field(F("current_a"),e.powerValid?e.current:NAN);field(F("power_mw"),e.powerValid?e.voltage*e.current*1000:NAN);field(F("stroke_id"),s.id);
 field(F("displacement_mm"),active?m.displacementMM:NAN);field(F("duration_s"),active?(millis()-s.startMS)/1000.0f:NAN);field(F("delivered_energy_mj"),active?s.integral.energyMJ:NAN);
 field(F("stored_energy_delta_mj"),active&&e.capacitorValid?Measurement::capacitorMJ(Config::capacitanceF(),e.capacitorV)-Measurement::capacitorMJ(Config::capacitanceF(),s.initialV):NAN);end();
}
inline void stroke(const StrokeRecord& s){
 float initial=Measurement::capacitorMJ(Config::capacitanceF(),s.initialV),final=Measurement::capacitorMJ(Config::capacitanceF(),s.finalV),delta=final-initial;
 bool valid=s.valid&&!s.integral.invalid&&!s.timedOut&&!s.motionError&&s.integral.count>=2&&Measurement::finiteValue(initial)&&Measurement::finiteValue(final)&&(Config::SIMULATION_MODE||(Config::CALIBRATION_VERIFIED&&Config::SENSOR_BANDWIDTH_VERIFIED));
 float efficiency=(Config::SIMULATION_MODE||Config::EFFICIENCY_BOUNDARIES_COMPATIBLE)&&valid&&s.integral.energyMJ>0?delta/s.integral.energyMJ*100:NAN;
 bool implausible=Measurement::finiteValue(efficiency)&&efficiency>100.001f;if(implausible)valid=false;
 float required=Measurement::requiredMJ(s.displacement,Config::REQUIRED_ENERGY_MJ_PER_25MM);
 bool after=Config::SIMULATION_MODE||Config::MEASUREMENT_POINT==Config::Boundary::AfterRectifier;
 float actual=Config::PASS_FAIL_METRIC==Config::Acceptance::Stored?delta:Config::PASS_FAIL_METRIC==Config::Acceptance::Delivered?(after?s.integral.energyMJ:NAN):(!after&&Config::MEASUREMENT_POINT==Config::Boundary::ConditionedGenerator?s.integral.energyMJ:NAN);
 bool measured=s.source==TravelSource::Measured||s.source==TravelSource::FixedEndpoint||(Config::SIMULATION_MODE&&s.source==TravelSource::Simulated);
 Measurement::Result result=Measurement::evaluate(valid,measured,s.displacement,Config::MIN_STROKE_MM,Config::MAX_STROKE_MM,actual,required);
 base(F("stroke"));field(F("stroke_id"),s.id);text(F("direction"),direction(s.direction));field(F("displacement_mm"),s.displacement);text(F("displacement_source"),source(s.source));
 field(F("duration_s"),(s.endMS-s.startMS)/1000.0f);field(F("window_duration_s"),(s.finishMS-s.startMS)/1000.0f);
 field(F("delivered_energy_mj"),after?s.integral.energyMJ:NAN);field(F("generator_energy_mj"),!after&&Config::MEASUREMENT_POINT==Config::Boundary::ConditionedGenerator?s.integral.energyMJ:NAN);
 field(F("stored_energy_delta_mj"),delta);field(F("capacitor_voltage_initial"),s.initialV);field(F("capacitor_voltage_final"),s.finalV);field(F("capacitor_energy_initial_mj"),initial);field(F("capacitor_energy_final_mj"),final);
 field(F("peak_power_mw"),s.integral.peakMW);field(F("average_power_mw"),s.finishMS>s.startMS?s.integral.energyMJ/((s.finishMS-s.startMS)/1000.0f):NAN);
 field(F("efficiency_pct"),efficiency);text(F("efficiency_reason"),implausible?F("Efficiency above 100 percent - accounting error"):Measurement::finiteValue(efficiency)?F("Same electrical accounting window"):F("Compatible calibrated measurements unavailable"));
 field(F("required_energy_mj"),required);field(F("achievement_pct"),Measurement::finiteValue(required)?actual/required*100:NAN);
 text(F("result"),result==Measurement::Result::Pass?F("PASS"):result==Measurement::Result::Fail?F("FAIL"):F("INCONCLUSIVE"));boolean(F("evaluation_provisional"),!Config::REQUIREMENT_BOUNDARY_CONFIRMED||!Config::LINEAR_SCALING_CONFIRMED);boolean(F("valid"),valid);
 field(F("sample_count"),s.integral.count);field(F("max_sample_gap_ms"),s.integral.maxGapUS/1000.0f);
 Serial.print(F(",\"errors\":["));bool comma=false;
 if(s.timedOut){Serial.print(F("\"Stroke timeout\""));comma=true;}
 if(s.motionError){if(comma)Serial.print(',');Serial.print(F("\"Motion sensor error\""));comma=true;}
 if(s.integral.invalid||!s.valid){if(comma)Serial.print(',');Serial.print(F("\"Invalid electrical sample or excessive sampling gap\""));comma=true;}
 if(!Config::SIMULATION_MODE&&(!Config::CALIBRATION_VERIFIED||!Config::SENSOR_BANDWIDTH_VERIFIED)){if(comma)Serial.print(',');Serial.print(F("\"Calibration or bandwidth unverified\""));comma=true;}
 if(implausible){if(comma)Serial.print(',');Serial.print(F("\"Efficiency above 100 percent\""));}
 Serial.print(']');end();
}
}
