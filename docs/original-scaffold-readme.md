# Kinetic Energy Harvesting — Live Performance Monitor

**GNG1103 Engineering Design | Naroch Technologies Prototype**

A local Windows measurement application: React + TypeScript + Vite + Recharts dashboard, Node.js/WebSocket USB bridge, simulation engine and modular Arduino C++ firmware. It runs offline after setup. No cloud account or deployment is needed. Original CAD files in the parent folder are untouched.

## Start here — no board required

On this PC, dependencies and the production dashboard have been prepared. Open **start.bat** and keep its terminal window open. Then visit **http://127.0.0.1:8787**. If another copy is already running, the launcher opens that copy.

The normal launcher uses the project-local Node.js runtime directly; it does not require PowerShell script execution to be enabled.

On a fresh Windows x64 PC, run **setup.bat** once with internet access, then **start.bat**. Setup downloads an official portable Node.js 24 LTS runtime into `.runtime`, verifies its SHA-256 hash and installs the lockfile dependencies. It does not alter system PATH or Windows security settings. PowerShell must be permitted by your organization to run local scripts; see troubleshooting if it is restricted.

The first launch starts a clearly labelled **SIMULATION MODE** session. Automatic extension/retraction strokes include passing and failing cases. Pause Auto demo and use the buttons to inject PASS, FAIL, sensor error, negative capacitor-energy change or a partial stroke. Open any history row to inspect its electrical accounting. Use CSV and session-summary export before a demonstration.

**Nothing currently displayed is a real prototype measurement.** The software has no confirmed board, sensors, capacitor, wiring or generator-voltage range. The demonstration uses a separate example capacitor of 0.01 F (10,000 µF), rated 5.5 V, with a simulated discharge load between strokes. Those are not specifications for your hardware.

## What is implemented

- Six live cards; actual-sample voltage plot; grouped per-stroke energy chart; position/endpoint-aware rod illustration; history with detailed records; CSV and JSON exports; separate current/cumulative energy accounting.
- Structured protocol v1 JSON Lines at 115200 baud; bounded line parser; validation shared by browser/server; deduplication; disconnect/error detection; serial-port selection and automatic reconnect; browser WebSocket reconnect and snapshot replay.
- Local saved sessions (`data/*.json`), including restore on restart. Starting a new session archives the previous one, rather than deleting it. Switching between serial and simulator starts a new session to avoid mixing sources.
- Firmware state machine, trapezoidal power integration using actual `micros()` intervals, timeout handling, configurable settling, signed capacitor-energy changes, sample-gap validity and provisional acceptance evaluation.
- Simulation, calibrated-position driver interface, endpoint-switch driver, Hall pulse trigger, manual measurement window and conditioned analog electrical interface. See the hardware guide for exactly what is unverified.

## Hardware later

1. Confirm the board model, motion sensor arrangement, current sensor, measured capacitance, capacitor voltage rating, resistor divider values, ADC reference/resolution and generator/rectifier maximum voltage and pulse duration.
2. Confirm with the client whether the 35 mJ/25 mm rule applies before rectification, after rectification or to net capacitor storage; also confirm linear scaling and the measurement window.
3. Review [wiring](docs/wiring.md) and [calibration](docs/calibration.md) with your lab supervisor. No pin wiring is prescribed for unknown parts.
4. Edit `arduino/energy_monitor/config.h` and implement the selected unverified vendor driver. Set `KINETIC_SIMULATION` to `0` only once the configuration is complete. Real-mode startup refuses incomplete drivers.
5. Open `arduino/energy_monitor/energy_monitor.ino` in Arduino IDE. Select the **actual** board, compile, then upload when it is connected. The Uno build used during development is a reference compatibility check, not a board selection for your project.
6. Close Arduino Serial Monitor so it does not hold the port. Start the local application, select the USB port and click Connect. A serial-connected board running simulation firmware still shows SIMULATION MODE.

## Measurement meaning and limitations

`delivered_energy_mj` means **Electrical Energy Delivered After Rectification**, only when that boundary is selected. Coil-output energy is null/unavailable unless a verified conditioned generator driver is implemented. Ordinary ADC inputs and low-rate I²C sensors cannot be presumed to capture arbitrary generator pulses.

Capacitor energy is `0.5*C*V²*1000` in mJ; internal C is in farads. Negative changes are retained. Current storage includes idle discharge; cumulative stroke changes do not. Average power uses the entire electrical accounting window (including settling); movement duration is reported separately. Efficiency requires compatible boundaries/windows and positive input energy. Above-100% efficiency remains visible and invalidates acceptance.

PASS/FAIL is **provisional** until the acceptance boundary and scaling rule are confirmed. Assumed/unknown travel, out-of-range/partial travel, unverified real calibration/bandwidth, sensor failures or missing relevant energy data produce INCONCLUSIVE. Software validity is not a substitute for an uncertainty budget or the client's acceptance decision.

On small UART boards the firmware sends live JSON **between** real capture windows, protecting acquisition from serial-write blocking. The completed stroke record is sent automatically. The desktop simulator streams 10 Hz visuals during strokes. Implement a nonblocking transmit queue or a verified buffered/native-USB acquisition driver if continuous in-stroke hardware telemetry is required. Actual timing gaps are checked; no uniform sampling rate is claimed from the configured target alone. See [architecture](docs/architecture.md).

## Developer commands

With Node.js 22.12+ and npm installed:

```text
npm ci
npm test
npm run build
npm start
```

`npm run dev` starts the Node bridge on 8787 and Vite on 5173 together. `npm run simulator` emits protocol JSON Lines to stdout, useful for parser testing. Production `npm start` serves both dashboard and bridge on 8787. All listeners bind to `127.0.0.1`.

Build tools use WebAssembly distributions to work on PCs that block downloaded native Node build modules. The UI uses authored responsive CSS instead of Tailwind's native-dependent build plugin. USB normally uses SerialPort; a pure-Python pyserial fallback is included for hosts that cannot load its native binding. Its optional virtual environment is installed by setup when Python is available.

## Source map

| Folder | Purpose |
|---|---|
| `arduino/energy_monitor` | Sketch, hardware configuration, motion/electrical interfaces and math |
| `shared` | Versioned schemas, energy math, CSV, reference position detector |
| `server/src` | USB transport, HTTP/WebSocket bridge and session store |
| `website/src` | React dashboard, connection hook and styles |
| `simulator` | Physically consistent synthetic driver and JSONL emitter |
| `tests` | Node tests, integration tests and native C++ golden cases |
| `docs` | Wiring placeholders, hardware, calibration, architecture, troubleshooting |

See [validation](docs/validation.md) for tested scope and remaining hardware checks.
