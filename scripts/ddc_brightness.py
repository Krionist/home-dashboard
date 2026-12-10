#!/usr/bin/env python3
"""Pi + HDMI panel: speaks FreeKiosk's REST subset so the dashboard's `brightness.freekiosk: {}` works in plain Chromium.
POST /api/brightness {"value": 1-100} -> ddcutil setvcp 10. Needs: sudo apt install ddcutil; modprobe i2c-dev (+ i2c-dev in /etc/modules-load.d).
Run: sudo python3 ddc_brightness.py   (systemd unit: ExecStart=/usr/bin/python3 /home/tibi/ddc_brightness.py, User=root)"""
import json, subprocess
from http.server import BaseHTTPRequestHandler, HTTPServer

class H(BaseHTTPRequestHandler):
    def _send(self, code=200):
        self.send_response(code)
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Headers', '*')
        self.send_header('Access-Control-Allow-Private-Network', 'true')  # https page -> 127.0.0.1
        self.send_header('Content-Length', '0')
        self.end_headers()

    do_OPTIONS = lambda self: self._send(204)

    def do_POST(self):
        body = self.rfile.read(int(self.headers.get('Content-Length') or 0))
        if self.path == '/api/brightness':
            try:
                v = max(1, min(100, int(json.loads(body)['value'])))
            except (ValueError, KeyError, TypeError):
                return self._send(400)
            return self._send(200 if subprocess.run(['ddcutil', 'setvcp', '10', str(v)]).returncode == 0 else 500)
        self._send(200)  # /api/screen/on, /api/wake: the panel is always on

HTTPServer(('127.0.0.1', 8080), H).serve_forever()
