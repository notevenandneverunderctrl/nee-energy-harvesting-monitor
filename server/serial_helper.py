"""Pure-Python USB serial transport; stdout carries ONLY helper JSON Lines.
The local Node server still validates every device protocol message.
"""
import json
import sys
import os
import threading
import serial
from serial.tools import list_ports

def emit(value):
    print(json.dumps(value), flush=True)

if len(sys.argv) != 2:
    raise SystemExit('Provide --list or a serial port')
if sys.argv[1] == '--list':
    emit([{'path': p.device, 'manufacturer': p.manufacturer or '', 'friendlyName': p.description} for p in list_ports.comports()])
    raise SystemExit(0)
try:
    device = serial.Serial(sys.argv[1], int(os.environ.get("KINETIC_BAUD", "38400")), timeout=0.1, write_timeout=1)
    emit({'event': 'open'})
    def writer():
        for line in sys.stdin:
            try:
                device.write(line.encode('ascii'))
            except Exception as exc:
                emit({'event': 'error', 'message': str(exc)})
                return
    threading.Thread(target=writer, daemon=True).start()
    while True:
        chunk = device.read(min(device.in_waiting or 1, 4096))
        if chunk:
            emit({'event': 'data', 'data': chunk.decode('utf-8', errors='replace')})
except Exception as exc:
    emit({'event': 'error', 'message': str(exc)})
    raise SystemExit(1)
