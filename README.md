# N.E.E — Energy Harvesting Monitor

GNG1103 project by **Non Electrical Engineers (N.E.E)**: Ansel Anu Thomas,
George Nor, Laurie Paquet, Hamish MacGregor, and Sara Yau.

A React/TypeScript dashboard with a local Node.js USB serial server and
Arduino Uno firmware for capacitor-voltage monitoring and Hall-sensor cycle counting.

## Download and run (Windows x64)

1. On GitHub, choose **Code → Download ZIP**, then extract it completely.
2. Run **setup.bat** once with internet access. It downloads and verifies a
   project-local Node.js runtime, installs dependencies and builds the website.
3. Run **start.bat** and keep it running.
4. Open **http://127.0.0.1:8787**. ChatGPT/Codex is not required.

If your computer blocks PowerShell scripts, use the developer setup below
or ask your administrator; do not disable organizational security policies.

## Developer setup

Install Node.js 22.12+ and npm, then run:

```sh
npm ci
npm run build
npm start
```

Simulation can run without hardware. USB support uses SerialPort, with an
optional Python/pyserial fallback installed by the Windows setup when available.

## Arduino used for the prototype

Open **arduino/capacitor_monitor/capacitor_monitor.ino** in Arduino IDE.
Select Arduino Uno and your board's port, then upload. Close Serial Monitor
before connecting that port through the dashboard. Baud rate is **38400**.
`arduino/energy_monitor` is an older general simulation/driver scaffold, not the
final prototype sketch. Override server speed with `KINETIC_BAUD=115200` if
intentionally using that older sketch.

The prototype uses one KY-024 Hall module (DO on digital 2), a nominal 0.47 F,
5.5 V capacitor and a nominal 10k/10k divider feeding A0. USB powers the Uno.
See [single-sensor wiring and limitations](docs/single-hall-cycle.md) before
connecting hardware. Verify polarity, actual voltage, rectification and protection;
software voltage warnings cannot protect the capacitor or board.

The first bottom detection sets a baseline. Each subsequent bottom detection
marks one up/down cycle if full mechanical travel occurs. The target is
70 mJ per cycle; half is an average per stroke, not proof that each stroke
individually produced 35 mJ. Net stored energy uses 0.5*C*(Vfinal²-Vinitial²).
Capacitance, resistor assignments and ADC reference need calibration.

## Demonstrations versus measurements

The dashboard includes a prominently labelled **sensor-driven demonstration**.
Its count comes from the Hall sensor, but its 65–75 mJ cycle energy and matching
ideal capacitor voltage are **simulated illustrative values**, not measured
prototype output or validated predictions. The raw hardware readings remain
separate and exports retain raw measurement data. The separate desktop simulator
also produces synthetic data and is labelled accordingly.

## Tablet display

Connect the PC and tablet to the same trusted Wi-Fi or phone hotspot. Keep the
Arduino on USB to the PC. Open **http://PC-IPv4-address:8787** on the tablet and
tap **Full screen**. A local Windows firewall exception may be required for TCP
8787; restrict it to the local subnet. Restart the server after changing networks.
University Wi-Fi may isolate clients. No HTTPS certificate is included.

The server listens on the local network (0.0.0.0), with private-IP origin checks.
There is no login; use a trusted network and do not port-forward it to the internet.
Network peers can access readings and dashboard controls.

## Validation and source

```sh
npm test
npm run build
```

- `website/`: dashboard, graphs, fullscreen and team section
- `server/`: local HTTP/WebSocket server and serial adapters
- `shared/`: message schemas, energy calculations and illustrative demo model
- `arduino/capacitor_monitor/`: final Uno cycle firmware
- `tests/`: protocol, calculations, server and demo-model tests
- `docs/`: hardware notes and older scaffold documentation (some describe the
  original 115200-baud generic firmware rather than the final sketch)

Runtime/dependencies, personal saved sessions and credentials are excluded from
the source download. Developed with AI assistance; bench validation remains
necessary for quantitative engineering claims.
