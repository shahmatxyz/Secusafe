"""Local Secusafe web server. No transaction files are written to disk."""
import json
import mimetypes
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

import os
from api_handler import ApiHandler

ROOT = Path(__file__).resolve().parents[1] / 'frontend'
PORT = int(os.getenv('PORT', '8765'))
ASSETS = json.loads((ROOT / 'assets.json').read_text())


class Handler(ApiHandler):
    def do_GET(self):
        name = urlsplit(self.path).path.removeprefix('/') or 'index.html'
        if name not in ASSETS:
            return self.reply(404, {})
        self.reply(200, (ROOT / ASSETS[name]).read_bytes(), mimetypes.guess_type(name)[0])

if __name__ == '__main__':
    with ThreadingHTTPServer(('127.0.0.1', PORT), Handler) as server:
        print(f'Secusafe http://127.0.0.1:{PORT}', flush=True)
        server.serve_forever()
