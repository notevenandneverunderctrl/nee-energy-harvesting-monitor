# Hardware configuration

The hardware configuration is centralized in `arduino/energy_monitor/config.h`. The browser displays device configuration, not an independently editable second source of truth. `shared/protocol.ts` holds a separate desktop simulation configuration. Simulation example values must never become unlabelled real measurements.

## Information needed from your lab

| Item | Status / needed information |
|---|---|
| Board | TO_BE_CONFIRMED; processor, ADC limits/reference/resolution, USB/UART type |
| Motion sensor | TO_BE_CONFIRMED; model, power/logic levels, geometry, timing |
| Capacitor | TO_BE_CONFIRMED; measured C, tolerance, ESR, leakage, rated V, temperature |
| Divider | TO_BE_CONFIRMED; measured R1/R2 on both voltage channels, tolerance, input impedance |
| Current sensor | TO_BE_CONFIRMED; offset, scale, signed range, burden, bandwidth |
| Generator | TO_BE_CONFIRMED; AC/DC, peak polarity/voltage/current and pulse width |
| Measurement point | TO_BE_CONFIRMED; circuit schematic and where V/I are sampled |
| Acceptance | TO_BE_CONFIRMED; coil/rectifier/storage boundary, scaling, uncertainty treatment |

## Motion interfaces

- **SimulationMotion:** implemented synthetic position, 25 mm strokes, alternating direction. No hardware claim.
- **PositionMotion:** implemented threshold/reversal/stationary logic over calibrated position readings. Add the confirmed vendor library in the relevant subclass. VL53L0X/VL53L1X adapters currently return `begin=false`; no library/model is assumed. Verify sample rate, minimum distance, reflectivity and alignment on your actual target.
- **UnverifiedUltrasonicDriver:** safe placeholder. HC-SR04 is often poorly suited to a short, fast 25–50 mm travel measurement; verify blind zone, beam width and timing. Use an asynchronous trigger/echo driver, not `pulseIn()` blocking acquisition. Logic voltage must be confirmed.
- **EndpointMotion:** generic two-switch driver with debounce and `INPUT_PULLUP`; unverified on real hardware. Leaving a known endpoint starts a stroke. Reaching the other endpoint yields the configured known travel (`fixed_endpoint`), never continuous position. Returning to the same endpoint does not invent full travel. Without a confirmed separation, displacement is unavailable. A one-switch installation should use a dedicated driver or Manual/Hall event-only mode; one switch does not establish two endpoints.
- **HallPulseMotion:** one debounced active edge opens a timed measurement window. Direction and displacement remain unknown. Confirm whether the Hall device is a switch, latch or analog device; this generic digital pulse adapter cannot infer exact travel.
- **ManualMotion:** `stroke\n` command begins a configurable window; configured travel is `assumed`, so acceptance remains INCONCLUSIVE.

Positive position is defined as extension. Reverse the calibrated driver if its coordinate axis is opposite. Thresholds/hysteresis must be measured against actual noise. Position-based start detection has latency and can miss electrical energy before threshold crossing; establish pre-trigger sampling or an earlier trigger if required for your acceptance boundary. Settling ends when its period elapses, or before the next detected stroke, so adjacent windows do not overlap. A timeout invalidates the stroke.

## Electrical interfaces

`ElectricalReading` separates power and capacitor-voltage validity. The core does not depend on the sensor model. `ConditionedAnalogElectrical` supports a positive DC voltage divider and a calibrated signed current-channel voltage. It checks ADC saturation, capacitor rating, sample validity and channel skew. It does not set a guessed ADC reference or resolution: configure the board's actual ADC behavior first. An ADC zero-code is conservatively considered out of calibrated range in this generic driver; calibrate a custom driver to distinguish a valid true zero from clipping.

`UnverifiedElectricalAdapter` returns unavailable. Implement a confirmed shunt/amplifier, INA219-compatible DC or higher-rate synchronized DAQ driver there. For an INA219, measure conversion timing and pulse response, configure range and shunt correctly, and prove it captures the pulse spectrum; otherwise it cannot verify delivered energy. Acquisition needs timestamps representing the sensor's conversion window, not just the I²C read call time.

The conditioned-generator boundary is an extension point, not a claim that the generic analog divider can measure bipolar coil energy. A verified signed voltage/current front end, time synchronization and bandwidth validation are required. Keep generator energy unavailable until that driver is implemented.

Set real `CALIBRATION_VERIFIED` and `SENSOR_BANDWIDTH_VERIFIED` true only after documented bench checks. Unknown capacitance/rating/reference/ADC pins make startup fail safely. `EFFICIENCY_BOUNDARIES_COMPATIBLE` must reflect the actual branch loads and accounting window.

## Deployment limits

The Arduino/USB monitor is lab equipment, not the final 50 × 150 mm cylindrical product. No ten-year reliability, −40 °C to 85 °C qualification, safety certification or CAD $100 complete BOM has been demonstrated. Resolve component availability before finalizing a BOM or enclosure.
