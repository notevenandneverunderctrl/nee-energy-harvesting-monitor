// Uno capacitor-voltage monitor. USB powers the board separately.
// A0 reads the midpoint of a two-10k divider; NEVER connect cap + to 5V.
// First test with the known 3.3V source. Verify project voltage/polarity
// and disconnect the 3.3V test source before attaching the capacitor.
const float CAPACITANCE_F = 0.47f;
const float ADC_REFERENCE_V = 5.0f; // nominal: replace after measurement
const float TOP_RESISTOR_OHM = 10000.0f; // replace after identifying positions
const float BOTTOM_RESISTOR_OHM = 10000.0f;
// HIGH near was verified on this user's KY-024. DO -> digital 2.
const byte HALL_PIN = 2;
bool lastHall=false, stableHall=false, armed=false, haveBaseline=false;
unsigned long hallChanged=0, cycleStart=0, cycleCount=0, lastDetection=0;
float baselineV=0, cycleEnergy=0, cycleSeconds=0;
bool voltageFault=false, cycleValid=false, paused=false;
unsigned long lastSend = 0;

float readVoltage() {
  unsigned long sum=0;
  for(byte i=0;i<16;i++) sum+=analogRead(A0);
  float raw=sum/16.0f;
  float voltage=raw*ADC_REFERENCE_V/1023.0f*
    (TOP_RESISTOR_OHM+BOTTOM_RESISTOR_OHM)/BOTTOM_RESISTOR_OHM;
  voltageFault=raw>=1020 || voltage>=5.3f;
  return voltage;
}

void checkHall(unsigned long now) {
  if(haveBaseline && now-cycleStart>30000UL) {
    haveBaseline=false; cycleValid=false; paused=true;
  }
  bool near=digitalRead(HALL_PIN)==HIGH;
  if(near!=lastHall) {lastHall=near; hallChanged=now;}
  if(now-hallChanged < (near ? 12UL : 100UL)) return;
  // Require release before a new detection, including after startup.
  if(!near) armed=true;
  if(near!=stableHall) {
    stableHall=near;
    if(near && armed && (!haveBaseline || now-lastDetection>=300UL)) {
      armed=false; lastDetection=now;
      float v=readVoltage();
      if(voltageFault) {haveBaseline=false; cycleValid=false; return;}
      if(haveBaseline) {
        cycleCount++; cycleValid=true;
        cycleSeconds=(now-cycleStart)/1000.0f;
        cycleEnergy=500.0f*CAPACITANCE_F*(v*v-baselineV*baselineV);
      }
      haveBaseline=true; paused=false; baselineV=v; cycleStart=now;
    }
  }
  // A long interruption must not silently become one complete cycle.

}
char command[24];
byte commandLength = 0;
bool discardCommand = false;

// Keep sensing while USB output waits for UART buffer space.
// checkHall never writes serial data, so this cannot recurse.
class SensorAwareOutput : public Print {
 public:
 size_t write(uint8_t value) override {
   while(Serial.availableForWrite()==0) checkHall(millis());
   checkHall(millis());
   return Serial.write(value);
 }
} output;

void header(const __FlashStringHelper *type) {
  output.print(F("{\"protocol_version\":1,\"device_id\":\"uno-capacitor\",\"boot_id\":\"usb-session\",\"measurement_mode\":\"real\",\"t_ms\":"));
  output.print(millis());
  output.print(F(",\"type\":\"")); output.print(type); output.print('"');
}

void configuration() {
  header(F("config"));
  output.println(F(",\"config\":{\"board\":\"Arduino Uno\",\"motion_sensor\":\"One KY-024 bottom endpoint; digital 2\",\"capacitor_capacitance_f\":0.47,\"capacitor_voltage_rating\":5.5,\"measurement_point\":\"unconfirmed\",\"acceptance_metric\":\"stored\",\"requirement_confirmed\":false,\"scaling_confirmed\":false,\"energy_per_25mm_mj\":35,\"min_stroke_mm\":25,\"max_stroke_mm\":50,\"sample_interval_ms\":500,\"max_sample_gap_ms\":1000,\"bandwidth_verified\":false,\"boundary_compatible\":false,\"calibration_verified\":false,\"notes\":[\"Bottom-to-bottom cycle monitor; 70mJ target, average per stroke is half. No individual-stroke verification.\",\"Nominal 5V ADC reference and 10k/10k divider; calibration pending.\",\"0.47F is nominal. Energy uses nominal capacitance and ADC reference; uncalibrated. Full travel must be checked physically.\",\"Verify capacitor polarity, voltage and clamp before connection.\"]}}"));
  header(F("calibration"));
  output.println(F(",\"verified\":false,\"message\":\"Uncalibrated cycle estimates; individual strokes are not measured.\"}"));
}

void setup() {
  Serial.begin(38400);
  pinMode(A0, INPUT);
  pinMode(HALL_PIN, INPUT);
  lastHall=stableHall=digitalRead(HALL_PIN)==HIGH;
  header(F("connected"));
  output.println(F(",\"firmware\":\"capacitor-cycle/1.4\"}"));
  configuration();
}

void loop() {
  while (Serial.available()) {
    char c = Serial.read();
    if (c == '\r') continue;
    if (c == '\n') {
      command[commandLength] = 0;
      if (!discardCommand && strcmp(command, "reset") == 0) {
        cycleCount=0; cycleEnergy=0; cycleSeconds=0;
        haveBaseline=false; cycleValid=false; paused=false; armed=false;
        lastDetection=0; hallChanged=millis();
        lastHall=stableHall=digitalRead(HALL_PIN)==HIGH;
      }
      if (!discardCommand && strcmp(command, "config") == 0) configuration();
      if (!discardCommand && strcmp(command, "stroke") == 0) {
        header(F("warning"));
        output.println(F(",\"code\":\"NO_STROKE_SENSOR\",\"message\":\"Voltage-only firmware cannot measure an individual stroke.\"}"));
      }
      commandLength = 0; discardCommand = false;
    } else if (!discardCommand) {
      if (commandLength < sizeof(command)-1) command[commandLength++] = c;
      else discardCommand = true;
    }
  }
  unsigned long now = millis();
  checkHall(now);
  if (now-lastSend < 500) return;
  lastSend = now;
  float voltage=readVoltage();
  if(voltageFault) {haveBaseline=false; cycleValid=false;}
  float energy = 500.0f * CAPACITANCE_F * voltage * voltage;
  unsigned long sentCount=cycleCount;
  float sentCycleEnergy=cycleEnergy, sentCycleSeconds=cycleSeconds;
  bool sentCycleValid=cycleValid;
  header(F("live"));
  output.print(F(",\"state\":\"IDLE\",\"position_mm\":null,\"position_source\":\"unknown\",\"endpoint\":\"unknown\",\"direction\":\"unknown\",\"capacitor_voltage\":"));
  output.print(voltage, 4);
  output.print(F(",\"capacitor_energy_mj\":")); if(voltageFault) output.print(F("null")); else output.print(energy, 3);
  output.print(F(",\"cycle_count\":")); output.print(sentCount);
  output.print(F(",\"cycle_energy_mj\":"));
  if(sentCycleValid) output.print(sentCycleEnergy,3); else output.print(F("null"));
  output.print(F(",\"cycle_duration_s\":"));
  if(sentCycleValid) output.print(sentCycleSeconds,3); else output.print(F("null"));
  output.print(F(",\"cycle_status\":\""));
  if(voltageFault) output.print(F("voltage_error"));
  else if(paused) output.print(F("paused"));
  else if(haveBaseline) output.print(F("measuring"));
  else output.print(F("waiting"));
  output.print('"');
  output.println(F(",\"voltage_v\":null,\"current_a\":null,\"power_mw\":null,\"stroke_id\":0,\"displacement_mm\":null,\"duration_s\":null,\"delivered_energy_mj\":null,\"stored_energy_delta_mj\":null}"));
}
