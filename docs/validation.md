# Validation scope

Automated tests are in `tests/`. Run `npm test` and `npm run build`. `tests/firmware_core.cpp` can be compiled with a host C++11 compiler; it tests the same `measurement_core.h` used by the Arduino, including `micros()` rollover. No sensor, capacitor or board is required for software tests.

Covered cases include capacitor energy, farad conversion semantics, calibrated divider/ADC mapping, irregular trapezoidal integration, missing/invalid readings, sampling gaps, positive/negative storage, >100% efficiency, missing/assumed/partial displacement, provisional PASS/FAIL, configurable scaling, extension/retraction, stationary noise, reversal, serial chunk parsing, line-size limits, protocol versions, duplicate strokes, snapshot restore, CSV quoting/formula escaping and simulator consistency. Integration tests start the actual HTTP/WebSocket server with a temporary storage directory, verify simulation/export/origin rejection, confirm-required session reset and snapshot replay after reconnect.

The dashboard is also inspected in the local browser and the sketch is opened in Arduino IDE. A successful Uno compile is a reference target check only; the real board remains unconfirmed. No upload, sensor calibration, real energy measurement, real USB unplug/reconnect or hardware pulse-fidelity test can be completed without the actual equipment. Native serial discovery can be checked without opening a port.

Before Design Day: confirm exact components; review wiring/protection; calibrate and record uncertainty; bench-verify pulse capture and leading-edge trigger timing; test full/partial strokes, immediate reversal and idle load; compare energy with a reference instrument; test physical USB unplug/reconnect; confirm client measurement boundary, scaling and acceptance uncertainty treatment; rehearse offline from start.bat.

The complete application demonstrates engineering measurement accounting. It does not certify that the physical harvester meets 35 mJ/25 mm or the final product's environmental, lifetime or budget requirements.
