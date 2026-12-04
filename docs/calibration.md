# Calibration and uncertainty

Do these checks with the actual selected hardware before treating results as prototype performance.

1. **Capacitance:** measure the capacitor, including tolerance, voltage dependence, temperature, leakage and ESR relevant to the experiment. Enter measured µF; firmware converts once to F. If C is uncertain, stored energy is uncertain by the same relative amount to first order.
2. **ADC and dividers:** measure the actual ADC reference, verify resolution/core configuration and record measured resistor values. Use a trusted multimeter and several safe DC points across the expected range; fit offset/gain if necessary. Verify no saturation at peaks and acceptable ADC settling/source impedance.
3. **Current:** record zero offset after warm-up with no current, calibrate both polarities if relevant and verify scale with a known load/shunt. Account for shunt burden and sensor consumption. Low-current resolution must be sufficient relative to expected energy.
4. **Timing and pulses:** use an oscilloscope/known pulse source to establish pulse widths, peak range, sensor bandwidth, conversion-window delay and V/I skew. Compare integrated energy against a suitable reference instrument. A 200 Hz target loop cannot validate pulses narrower than its effective sample interval; increase verified acquisition performance or use an appropriate integrator/DAQ.
5. **Motion:** compare measured travel against a ruler/caliper over 25–50 mm. Characterize noise at rest and throughout travel, tune thresholds/debounce, verify extension/retraction and partial strokes, and test immediate reversal. Record trigger latency. A switched endpoint distance is configured known travel, not a continuous measurement.
6. **Accounting window:** inspect simultaneous traces to verify start precedes energy delivery and settling includes the intended electrical tail. Determine whether stored initial/final voltage is measured after sufficient settling. Loads/leakage within the window reduce net stored energy and must not be hidden.
7. **Acceptance:** obtain client confirmation of 35 mJ/25 mm's boundary and linear scaling. Choose `PASS_FAIL_METRIC` accordingly. Decide how uncertainty affects acceptance (e.g. lower confidence bound above threshold); the delivered rule currently compares point estimates and is explicitly provisional.

Useful approximate uncertainty relations (independent uncertainties, small-error approximation):

```text
Ecap = ½ C V²
u(Ecap)² ≈ (½ V² u(C))² + (C V u(V))²
Delta E = ½ C (Vf² − Vi²)
u(Delta E)² ≈ [½ (Vf²−Vi²)u(C)]² + [C Vf u(Vf)]² + [C Vi u(Vi)]²
```

Shared gain/reference errors correlate Vi and Vf; include covariance rather than assuming independence where applicable. Near equal initial/final voltage, relative uncertainty in their small energy difference can become large. Integration uncertainty also includes gain/offset, timing, skew, clipping and aliasing; repeated runs alone do not bound those systematic errors.

Save a calibration log with instruments, date, serial numbers, temperature, measurements, fitted coefficients, uncertainty, sample-rate/pulse checks and reviewer. Repeat zero checks during the demonstration. Only then enable real calibration/bandwidth flags. Do not silently tune sensor values to obtain PASS.
