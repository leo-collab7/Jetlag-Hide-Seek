#!/usr/bin/env python3
"""
Jet-lag online — Local Server & CORS Proxy for Live Flight APIs (Connect 4)
Zero external dependencies (Python 3 standard library only).

Usage:
    python3 serve_c4.py          # serves on http://localhost:8000
    python3 serve_c4.py 8080     # custom port

Unlocks:
  - /api/health          -> lets Connect 4 auto-detect local proxy availability
  - /api/brightdata      -> server-side Bright Data SERP & Google Flights proxy (zero CORS blocks)
  - /api/aviationstack   -> server-side AviationStack proxy (zero CORS / HTTPS-downgrade issues)
"""
import http.server
import json
import os
import socketserver
import sys
import urllib.error
import urllib.parse
import urllib.request

PORT = int(sys.argv[1]) if len(sys.argv) > 1 and sys.argv[1].isdigit() else 8000
ROOT_DIR = os.path.dirname(os.path.abspath(__file__))


def _read_resp(req, timeout=20):
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            body = r.read()
            hdrs = {k.lower(): v for k, v in r.headers.items()}
            return r.status, body, hdrs
    except urllib.error.HTTPError as e:
        body = e.read()
        hdrs = {k.lower(): v for k, v in (e.headers.items() if e.headers else [])}
        return e.code, body, hdrs


class C4Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT_DIR, **kwargs)

    def _send_json(self, code, data, extra_headers=None):
        raw = data if isinstance(data, (bytes, bytearray)) else json.dumps(data).encode('utf-8')
        self.send_response(code)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type, Authorization')
        self.send_header('Access-Control-Expose-Headers', 'x-brd-err-code, x-luminati-error')
        if extra_headers:
            for k, v in extra_headers.items():
                if v:
                    self.send_header(k, v)
        self.send_header('Content-Length', str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

    def do_OPTIONS(self):
        self.send_response(204)
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type, Authorization')
        self.end_headers()

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path == '/api/health':
            return self._send_json(200, {'ok': True, 'proxy': 'c4-local'})

        if parsed.path == '/api/aviationstack':
            qs = parsed.query
            urls = [
                f'https://api.aviationstack.com/v1/flights?{qs}',
                f'http://api.aviationstack.com/v1/flights?{qs}'
            ]
            last_code, last_body = 502, b'{"error":{"code":"proxy_error","message":"Upstream unreachable"}}'
            for u in urls:
                try:
                    req = urllib.request.Request(u, headers={'User-Agent': 'JetLagOnline/67'})
                    code, body, _ = _read_resp(req, timeout=12)
                    last_code, last_body = code, body
                    if b'https_access_restricted' in body and u.startswith('https://'):
                        continue
                    return self._send_json(code, body)
                except Exception as ex:
                    last_body = json.dumps({'error': {'code': 'proxy_error', 'message': str(ex)}}).encode('utf-8')
            return self._send_json(last_code, last_body)

        return super().do_GET()

    def do_POST(self):
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path == '/api/brightdata':
            length = int(self.headers.get('Content-Length', '0') or '0')
            raw_body = self.rfile.read(length) if length > 0 else b'{}'
            auth = self.headers.get('Authorization', '')
            endpoints = ['https://api.brightdata.com/request', 'https://ub.api.brightdata.com/request']
            last_code, last_body, last_hdrs = 502, b'{"error":"Bright Data unreachable"}', {}
            for ep in endpoints:
                try:
                    req = urllib.request.Request(
                        ep,
                        data=raw_body,
                        method='POST',
                        headers={
                            'Authorization': auth,
                            'Content-Type': 'application/json',
                            'User-Agent': 'JetLagOnline/67'
                        }
                    )
                    code, body, hdrs = _read_resp(req, timeout=22)
                    last_code, last_body, last_hdrs = code, body, hdrs
                    fwd = {k: hdrs[k] for k in ('x-brd-err-code', 'x-luminati-error') if k in hdrs}
                    return self._send_json(code, body, fwd)
                except Exception as ex:
                    last_body = json.dumps({'error': str(ex)}).encode('utf-8')
            return self._send_json(last_code, last_body)

        return self._send_json(404, {'error': 'Unknown API route'})


if __name__ == '__main__':
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.TCPServer(('', PORT), C4Handler) as httpd:
        print(f'Jet-lag online running at http://localhost:{PORT}/connect4.html')
        print(f'Lobby:                    http://localhost:{PORT}/index.html')
        print('Live API CORS proxy enabled for Bright Data SERP & AviationStack.')
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print('\nStopped.')
