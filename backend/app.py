"""Local Secusafe web server. No transaction files are written to disk."""
import json
import mimetypes
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

import os
import plotly
from analysis.risk import analyze
from analysis.graph import layout

ROOT = Path(__file__).resolve().parents[1] / 'frontend'
PORT = int(os.getenv('PORT', '8765'))
ASSETS = {'index.html': 'index.html', 'style.css': 'src/styles/globals.css', 'panels.js': 'src/components/panels.js', 'analysis.js': 'src/services/analysis.js', 'node_modules/lenis/dist/lenis.min.js': 'node_modules/lenis/dist/lenis.min.js', 'graph.js': 'src/pages/graph.js', 'transactions.js': 'src/pages/transactions.js', 'accounts.html': 'src/pages/accounts.html', 'transactions.html': 'src/pages/transactions.html', 'graph.html': 'src/pages/graph.html', 'upload.js': 'src/pages/upload.js'}


class Handler(BaseHTTPRequestHandler):
    def reply(self, status, data, mime='application/json'):
        if not isinstance(data, bytes):
            data = json.dumps(data, ensure_ascii=False).encode()
        self.send_response(status)
        self.send_header('Content-Type', mime + '; charset=utf-8')
        self.send_header('Content-Length', str(len(data)))
        self.send_header('Cache-Control', 'no-store')
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.end_headers()
        self.wfile.write(data)

    def log_message(self, *args):
        # URLs can contain account and transaction IDs.
        pass

    def do_GET(self):
        name = urlsplit(self.path).path.removeprefix('/') or 'index.html'
        if name == 'plotly.min.js':
            js = Path(plotly.__file__).parent / 'package_data/plotly.min.js'
            return self.reply(200, js.read_bytes(), 'application/javascript')
        if name not in ASSETS:
            return self.reply(404, {})
        self.reply(200, (ROOT / ASSETS[name]).read_bytes(), mimetypes.guess_type(name)[0])

    def do_POST(self):
        if self.path not in ('/api/risk', '/api/layout'):
            return self.reply(404, {})
        hosts = {f'localhost:{PORT}', f'127.0.0.1:{PORT}'}
        if self.headers.get('Host') not in hosts or self.headers.get('Origin') not in (
            None, *('http://' + host for host in hosts)
        ):
            return self.reply(403, {})
        if self.headers.get_content_type() != 'application/json':
            return self.reply(415, {})
        try:
            size = int(self.headers.get('Content-Length', 0))
            if not 0 < size <= 16 * 1024 * 1024:
                return self.reply(413, {'error': 'Недопустимый размер данных.'})
            payload = json.loads(self.rfile.read(size))
            result = layout(payload) if self.path == '/api/layout' else analyze(payload)
        except ValueError as exc:
            msg = str(exc)
            for source, target in [
                ('Duplicate transaction_id values:', 'Повторяются номера операций:'),
                ('Unparseable timestamp for:', 'Некорректная дата операции:'),
                ('amount must be', 'Проверьте положительную сумму.'),
                ('sender_account_age_days must be', 'Проверьте возраст счёта отправителя.'),
                ('Do not mix timestamps', 'Используйте единый формат часового пояса.'),
            ]:
                if msg.startswith(source):
                    msg = target + (msg[len(source):] if source.endswith(':') else '')
                    break
            return self.reply(422, {'error': msg[:400]})
        except Exception:
            return self.reply(500, {'error': 'Ошибка расчёта риска.'})
        self.reply(200, result)


if __name__ == '__main__':
    with ThreadingHTTPServer(('127.0.0.1', PORT), Handler) as server:
        print(f'Secusafe http://127.0.0.1:{PORT}', flush=True)
        server.serve_forever()
