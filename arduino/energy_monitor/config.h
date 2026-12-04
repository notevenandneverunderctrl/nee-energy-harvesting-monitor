#pragma once
#include <stdint.h>
// REAL HARDWARE IS NOT YET CONFIRMED. Negative values mean unconfigured.
// Simulation has its own EXAMPLE values; never copy those into a hardware report.
#ifndef KINETIC_SIMULATION
#define KINETIC_SIMULATION 1
#endif
namespace Config {
enum class MotionType { Unconfirmed, PositionAdapter, UltrasonicAdapter, LimitSwitches, HallPulse, Manual };
enum class ElectricalType { Unconfirmed, ConditionedAnalog, ExternalAdapter };
enum class Boundary { Unconfirmed, AfterRectifier, ConditionedGenerator };
enum class Acceptance { Stored, Delivered, Generator };
constexpr bool SIMULATION_MODE = KINETIC_SIMULATION != 0;
constexpr const char* ARDUINO_BOARD = "TO_BE_CONFIRMED";
constexpr const char* MOTION_SENSOR_MODEL = "TO_BE_CONFIRMED";
constexpr const char* CURRENT_SENSOR_MODEL = "TO_BE_CONFIRMED";
constexpr const char* GENERATOR_OUTPUT_TYPE = "TO_BE_CONFIRMED";
constexpr MotionType MOTION_SENSOR_TYPE = MotionType::Unconfirmed;
constexpr ElectricalType ELECTRICAL_SENSOR_TYPE = ElectricalType::Unconfirmed;
constexpr Boundary MEASUREMENT_POINT = Boundary::Unconfirmed;
constexpr Acceptance PASS_FAIL_METRIC = Acceptance::Stored;
constexpr bool REQUIREMENT_BOUNDARY_CONFIRMED = false;
constexpr bool LINEAR_SCALING_CONFIRMED = false;
constexpr bool CALIBRATION_VERIFIED = false;
constexpr bool SENSOR_BANDWIDTH_VERIFIED = false;
constexpr bool EFFICIENCY_BOUNDARIES_COMPATIBLE = false;
constexpr float CAPACITOR_CAPACITANCE_UF = -1.0f;
constexpr float CAPACITOR_VOLTAGE_RATING = -1.0f;
constexpr float VOLTAGE_DIVIDER_R1 = -1.0f; // ohms, rectifier channel
constexpr float VOLTAGE_DIVIDER_R2 = -1.0f;
constexpr float CAP_DIVIDER_R1 = -1.0f;
constexpr float CAP_DIVIDER_R2 = -1.0f;
constexpr float ADC_REFERENCE_V = -1.0f; // measured reference, not assumed 5 V
constexpr uint8_t ADC_BITS = 0;           // must match board/core configuration
constexpr float CURRENT_ZERO_V = -1.0f;
constexpr float CURRENT_AMPS_PER_VOLT = -1.0f;
constexpr float MAX_CONDITIONED_INPUT_V = -1.0f;
constexpr int CAP_VOLTAGE_PIN = -1;
constexpr int DELIVERED_VOLTAGE_PIN = -1;
constexpr int CURRENT_PIN = -1;
constexpr int RETRACTED_SWITCH_PIN = -1;
constexpr int EXTENDED_SWITCH_PIN = -1;
constexpr int HALL_PIN = -1;
constexpr bool SWITCH_ACTIVE_LOW = true;
constexpr float KNOWN_ENDPOINT_SEPARATION_MM = -1.0f;
constexpr float ASSUMED_MANUAL_TRAVEL_MM = 25.0f;
constexpr uint32_t SERIAL_BAUD_RATE = 115200;
constexpr float MIN_STROKE_MM = 25.0f;
constexpr float MAX_STROKE_MM = 50.0f;
constexpr float REQUIRED_ENERGY_MJ_PER_25MM = 35.0f;
constexpr uint32_t SAMPLE_INTERVAL_US = 5000;
constexpr uint32_t MAX_SAMPLE_GAP_US = 30000;
constexpr uint32_t MAX_CHANNEL_SKEW_US = 1500;
constexpr uint32_t LIVE_INTERVAL_MS = 250;
constexpr uint32_t STROKE_TIMEOUT_MS = 2000;
constexpr uint32_t MANUAL_WINDOW_MS = 600;
constexpr uint32_t SETTLING_MS = 80;
constexpr uint32_t DEBOUNCE_MS = 15;
constexpr float MOTION_START_MM = 0.6f;
constexpr float MOTION_REVERSAL_MM = 0.35f;
constexpr uint32_t MOTION_STOP_MS = 80;
namespace Demo {
constexpr float CAPACITANCE_F = 0.01f; // EXAMPLE 10,000 µF
constexpr float VOLTAGE_RATING = 5.5f;
constexpr float TRAVEL_MM = 25;
constexpr uint32_t CYCLE_MS = 3000;
constexpr uint32_t START_PHASE_MS = 1000;
constexpr uint32_t MOTION_MS = 500;
}
inline float capacitanceF() { return SIMULATION_MODE ? Demo::CAPACITANCE_F : CAPACITOR_CAPACITANCE_UF * 1e-6f; }
inline float capacitorRating() { return SIMULATION_MODE ? Demo::VOLTAGE_RATING : CAPACITOR_VOLTAGE_RATING; }
}
