# Wiring — intentionally pending component confirmation

**No final electrical pin map is provided yet.** Confirm the board, sensors, capacitor and expected voltage range before making connections. Do not connect an unknown generator to an Arduino pin. Do not treat the simulation's capacitor or voltage rating as hardware recommendations.

Conceptual measurement boundaries:

```text
Rod → moving magnet + coil → rectifier → measured DC branch → storage capacitor
         [coil energy ?]                [V × I integration]    [½ C V²]
```

The current sensor must measure the intended power-flow branch. The voltage must be measured at the matching electrical boundary. A series shunt's placement changes whether its dissipation is included. A load branch or a voltage-divider branch may consume energy that is not net storage. Draw and label those branches before deciding what efficiency means.

## Connection placeholders

| Signal | MCU pin | Conditioning | Status |
|---|---|---|---|
| Storage voltage | unassigned | verified divider + protection | pending |
| Rectifier output voltage | unassigned | verified divider + protection | pending |
| Current output | unassigned | confirmed shunt/amplifier/sensor | pending |
| Motion sensor | unassigned | confirmed power/logic/interface | pending |
| Ground/reference or isolation | not prescribed | depends on front end and USB grounding | pending |

Voltage-divider transfer is `Vadc = Vsource*R2/(R1+R2)`. Select ratios using the maximum possible source voltage, including transients and tolerance; verify ADC absolute maximum and recommended acquisition impedance from the board documentation. Divider loading draws `V/(R1+R2)` and can materially affect this low-energy harvester. Its leakage belongs in the energy budget.

Confirm protection, clamps, current limiting, filtering and ADC acquisition time with your supervisor. Do not rely on software to prevent overvoltage. Do not exceed the capacitor voltage rating. Check polarity, discharge stored energy safely before rewiring, and consider a physical overvoltage limiter. The capacitor must be suited to the real temperature and voltage environment.

USB independently powers the Arduino. USB ground can reference the circuit to a PC/earth. A floating or isolated generator front end may require differential sensing or isolation; do not join grounds by assumption. A rectifier alone does not guarantee isolation or remove all transient/bipolar hazards.

When hardware is confirmed, replace this placeholder with a reviewed schematic, exact pin table, component ratings, test points and maximum permitted voltages. Until then, run simulation with no generator wiring.
