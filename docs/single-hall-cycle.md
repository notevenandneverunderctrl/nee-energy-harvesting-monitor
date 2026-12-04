# Single Hall capacitor monitor

Sketch: arduino/capacitor_monitor/capacitor_monitor.ino. Uno, 38400 baud.
This version is saved for later upload; it does not change connected hardware automatically.

KY-024: + to Arduino 5V, G to GND, DO to digital 2, AO unused. HIGH near
was verified on this module. Keep the sensor clear of moving parts.
Capacitor 0.47 F / 5.5 V nominal. Divider: capacitor + to row 25,
10k F25-F27, 10k H27-H29, J27 to A0, capacitor - and Arduino GND to row 29.
Remove the 3.3V bench source from row 25 before connecting the capacitor.
Verify polarity and actual voltage. A Zener's nominal rating alone does not
establish working protection. Use secured insulated measurement leads.

The first detection after release sets the voltage baseline; consecutive bottom
detections delimit one complete cycle, assuming the mechanism performs its full
up/down travel. No direction or actual travel is measured. Require 40ms stable
near and 40ms release; holding the magnet near does not add counts. Moving
too quickly for this polling firmware can miss detections; verify ten physical
cycles produce ten counts after the initial baseline. After a pause over 30s,
the next detection establishes a fresh baseline instead of recording a long cycle.

Cycle energy = 500 * 0.47 * (Vfinal^2 - Vinitial^2) mJ. Negative results remain
negative. Average per stroke = cycle energy / 2. Target = 70mJ/cycle, not proof
that each individual stroke generated 35mJ. The dashboard presents uncalibrated
estimates, not acceptance PASS results. It shows the latest completed cycle;
generic stroke history remains empty. Session JSON exports include latest live
cycle values; the existing stroke CSV does not contain cycle records.

Reference voltage and divider are nominal pending calibration. Assign actual
10.02k/9.95k values once their top/bottom positions are identified. At about 0.1V
input this Uno divider resolves roughly 0.01V per ADC step; averaging is not a
substitute for accuracy. Capacitance tolerance, ESR, leakage and divider loading
affect stored-energy estimates. Clamp losses are not measured. A pause while
armed contributes leakage to the next cycle's net energy. Reset the Uno to
restart capture after positioning the mechanism and allowing the sensor to release.

Firmware 1.2 adds capture status and suppresses energy estimates if nominal input voltage reaches 5.3 V or ADC saturation is detected. This is an uncalibrated software warning, not overvoltage protection. A 30-second pause clears the prior cycle result and baseline. Hardware page uses the received board, sensor and capacitor configuration.
