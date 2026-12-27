import json
from http.server import BaseHTTPRequestHandler
from urllib.parse import urlsplit

if __package__:
    from .assistant import respond
else:
    from assistant import respond


class ApiHandler(BaseHTTPRequestHandler):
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

    def do_POST(self):
        path = urlsplit(self.path).path
        if path not in ('/api/risk', '/api/layout', '/api/chat') or path != getattr(self, 'route', path):
            return self.reply(404, {})
        host = self.headers.get('Host')
        origin = self.headers.get('Origin')
        if not host or (origin and origin not in (f'https://{host}', f'http://{host}')):
            return self.reply(403, {})
        if self.headers.get_content_type() != 'application/json':
            return self.reply(415, {})
        try:
            size = int(self.headers.get('Content-Length', 0))
            if not 0 < size <= 4 * 1024 * 1024:
                return self.reply(413, {'error': 'Недопустимый размер данных.'})
            payload = json.loads(self.rfile.read(size))
            if path == '/api/chat':
                return self.reply(*respond(payload))
            if not isinstance(payload, list) or not payload:
                raise ValueError('Нет данных для анализа.')
            if path == '/api/layout':
                if not all(isinstance(e, list) and len(e) == 2 and
                           all(type(i) is int and i >= 0 for i in e) for e in payload):
                    raise ValueError('Некорректные связи.')
                if len({i for e in payload for i in e}) > 1500:
                    raise ValueError('Граф превышает 1500 счетов.')
                if __package__:
                    from .analysis.graph import layout
                else:
                    from analysis.graph import layout
                result = layout(payload)
            else:
                if __package__:
                    from .analysis.risk import analyze
                else:
                    from analysis.risk import analyze
                result = analyze(payload)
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
