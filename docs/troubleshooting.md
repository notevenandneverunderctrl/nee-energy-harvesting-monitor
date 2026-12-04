# Troubleshooting

| Symptom | Action |
|---|---|
| No board present | Use SIMULATION MODE. Upload and hardware verification are not required for the software demo. |
| Dashboard does not open | Run start.bat and keep its window open; visit http://127.0.0.1:8787. Check its error text. |
| PowerShell refuses a local script | Follow your institution's approved script-running process or run the documented npm commands in an authorized terminal. Do not disable endpoint protection or change policy just for this project. |
| Start Monitor reports PowerShell scripts disabled | Replace the old launcher with the included Node-based `start.bat` and `scripts/launch.cjs`. Normal startup no longer uses PowerShell. The optional first-time setup script still uses PowerShell; the existing PC installation does not need setup again. |
| Node/dependencies missing | Run setup.bat once online. It installs a project-local runtime/dependencies. It does not install a Windows service. |
| Native build module blocked | This project uses esbuild/rollup WebAssembly packages. Run npm ci to install the lockfile versions; do not replace them with native packages to fix a build warning. |
| Serial binding blocked | Setup optionally creates .venv with pyserial; the Node bridge uses it automatically. Set KINETIC_PYTHON to another approved Python if needed. No serial fallback is needed for simulation. |
| COM port absent | Check the USB data cable, board power/driver and Windows Device Manager; refresh the port list. Do not assume every COM port is an Arduino. |
| Port busy | Close Arduino Serial Monitor/Plotter and other USB applications. The IDE itself may remain open. |
| Port disappears | The server retries the selected path. If Windows assigns a different port, choose that path and reconnect. |
| USB says connected but no measurements | The firmware must emit protocol v1 JSON Lines at 115200. Wait for reset, request config, verify actual board selection/firmware. Heartbeats distinguish idle from lost communication. |
| Hardware unconfigured | Confirm parts and review config.h; placeholders intentionally refuse real measurements. |
| INCONCLUSIVE | Open the record: missing/assumed travel, partial stroke, missing configuration, timeout, sensor errors, overvoltage, sample gaps, calibration or bandwidth may prevent acceptance. Do not change thresholds just to force PASS. |
| Negative net storage | This can be real load/leakage or a measurement fault. It is not clamped. Check accounting windows and uncertainty. |
| Efficiency >100% | Check capacitance, calibration, timing and branch boundaries. The value is visible and invalidates acceptance. |
| Current capacitor energy drops while idle | The simulator has a labelled discharge load. On real hardware, check actual loads, divider loading and capacitor leakage. |
| Stale plot after unplug | No new measurements are invented. Connection state reports loss; historical strokes remain visible. |
| Browser reconnecting | Keep the local server running. WebSocket reconnect will reload a snapshot. Reloading the browser does not delete server-side strokes. |
| Graph looks stepped | Plots connect actual samples with straight segments. No smoothing that fabricates measured points is used. |
| No in-stroke USB animation | The generic small-UART firmware limits telemetry during capture to protect integration. Completed records still arrive automatically; see architecture.md for the verified-driver upgrade path. |
| Port 8787 in use | If it is this application, start.bat opens it. Otherwise stop the other listener or choose PORT explicitly; do not terminate unrelated processes. |

Data is in `data/` under the project. Export before making changes. No secret credentials are required. To stop a manually started copy, press Ctrl+C in its terminal. New sessions archive old session files rather than deleting them.
