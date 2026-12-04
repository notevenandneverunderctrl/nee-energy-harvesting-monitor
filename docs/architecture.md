# Architecture and protocol

```text
MotionSensor + ElectricalSensor → firmware state machine / math → USB JSON Lines
                                                                  ↓
Desktop simulator → same protocol validation → Node session store → WebSocket
                                                                  ↓
                                                    React cards / charts / CSV
```

The browser cannot open USB itself. The Node serial bridge owns the port and normally uses SerialPort at 115200 baud. A Python pyserial subprocess is a fallback if native modules are blocked. No connection is opened merely because a port is listed. Reconnect uses bounded backoff; a five-second message gap marks communication lost. Close Arduino Serial Monitor before connecting.

`shared/protocol.ts` is the schema authority for the browser and Node server. All messages include `protocol_version=1`, `device_id`, `boot_id`, monotonic `t_ms`, `measurement_mode`, and `type`. Fields use SI units except explicitly suffixed `_mm`, `_mj`, `_mw` and `_ms`. Unsupported measurements use JSON `null`, never NaN, fabricated zero or an empty numeric string.

Types: `connected`, `config`, `calibration`, `heartbeat`, `live`, `stroke_started`, `stroke`, `warning`, `sensor_error`. Completed records include movement duration, electrical-window duration, actual integration sample count/max gap, capacitor initial/final voltage/energy and validity explanations. See the schema for every field. The backend recomputes capacitor change, efficiency and acceptance from the device's voltage, integrated input energy and declared configuration; it does not substitute a fake measurement for a missing one.

The serial parser buffers at most 8192 characters per line, discards oversize lines until newline and ignores malformed/schema-invalid records with a notice. Partial USB chunks are accumulated. Repeated `(device, boot, stroke)` records are deduplicated. Each physical serial `connected` announcement gets a host boot scope, since not every MCU has a persistent unique boot counter. A resetting device clears its live plot rather than drawing across a time reset.

Firmware acquisition uses unsigned timestamp differences so `micros()` rollover does not break integration. `millis()` elapsed intervals also use unsigned subtraction. A long-lived device's exported absolute `t_ms` wraps after about 49 days; segment/archive a session on that wrap or add a 64-bit clock adapter if multi-month capture is needed. PC receipt time is exported separately and is not used to integrate power.

## Stroke state machine

IDLE → started event → IN_PROGRESS → motion ended → SETTLING → completed record → IDLE. Invalid samples mark the active record invalid; timeout marks it inconclusive. If another stroke starts during settling, close the previous electrical window first, at that sample, and begin the next. A partial/unknown travel cannot verify the full requirement.

Position driver thresholds operate on calibrated positions; endpoint drivers operate on debounced transitions. A one-sensor Hall event is a timed window with unknown travel/direction. Real ToF and ultrasonic implementations remain placeholders until the exact vendor sensor is confirmed. The desktop reference position detector has explicit reversal tests. Characterize real driver latency before integrating electrical energy: the first threshold crossing may miss a pulse leading edge, requiring a pre-trigger buffer or earlier hardware trigger.

Generic AVR firmware protects capture by emitting lengthy live JSON only while idle; stroke records are sent at completion. Its 200 Hz target integration is checked against actual sample spacing, not assumed. Transmission of start/completion/config records can still introduce latency; the validity logic catches gaps within a capture, but the hardware must be benchmarked for leading-edge loss and rapid back-to-back strokes. Native-USB boards or a nonblocking TX queue can provide continuous hardware telemetry after validation. The desktop simulator's in-stroke animation does not imply that the generic small-UART firmware streams at that speed.

## Session storage and network scope

Snapshots are saved after configuration and strokes through a sequential write queue. `data/latest.json` restores the latest records on restart; per-session UUID JSON files archive earlier sessions. Live plot storage is bounded (600 displayed points, 100 persisted); stroke records are retained up to 10,000 per session, with a warning at the cap. They are never silently evicted. Exports include the full current history.

The server binds only loopback. Browser origins are checked, mutation endpoints require JSON, and arbitrary external origins are rejected. CSV cells are quoted and spreadsheet formulas are escaped. This is a local lab application, not a hardened internet service: do not tunnel it or bind it publicly without adding appropriate authentication and a security review.

`PORT` and `KINETIC_DATA_DIR` can override server port/storage for tests. `KINETIC_PYTHON` selects an existing Python with pyserial. `MONITOR_AUTO_SIM=1` starts simulation when explicitly desired; an existing saved session otherwise remains disconnected on restart to avoid mixing old data with a newly reset simulator.
