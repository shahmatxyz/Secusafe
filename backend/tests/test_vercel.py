import io
import json
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))
from api.layout import handler as Layout
from api.risk import handler as Risk


class FunctionTests(unittest.TestCase):
    def post(self, cls, payload, origin='https://demo.vercel.app'):
        body = json.dumps(payload).encode()
        fn = cls.__new__(cls)
        fn.path = cls.route
        from email.message import Message
        fn.headers = Message()
        fn.headers['Content-Type'] = 'application/json'
        fn.headers['Content-Length'] = str(len(body))
        fn.headers['Host'] = 'demo.vercel.app'
        fn.headers['Origin'] = origin
        fn.rfile = io.BytesIO(body)
        result = []
        fn.reply = lambda status, data: result.extend([status, data])
        fn.do_POST()
        return result

    def test_layout(self):
        code, data = self.post(Layout, [[0, 1], [1, 2]])
        self.assertEqual(code, 200)
        self.assertEqual(len(data['spring']), 3)

    def test_risk(self):
        code, data = self.post(Risk, [['T1', '2026-11-01 12:00:00', 'A', 'B', '2000', 'web', 'City', '10']])
        self.assertEqual(code, 200)
        self.assertIn('ml', data['T1'])

    def test_errors(self):
        self.assertEqual(self.post(Layout, [['a', 2]])[0], 422)
        self.assertEqual(self.post(Risk, [], 'https://other.example')[0], 403)


class ChatTests(unittest.TestCase):
    post = FunctionTests.post

    def setUp(self):
        from api.chat import handler
        self.handler = handler
        self.payload = {'context': {'page': 'accounts'}, 'question': 'Что проверить?'}

    def test_offline_and_input_validation(self):
        from unittest.mock import patch
        with patch('backend.assistant.api_key', return_value=''):
            self.assertEqual(self.post(self.handler, self.payload), [503, {'error': 'missing_key'}])
            self.assertEqual(self.post(self.handler, {})[0], 400)
            self.assertEqual(self.post(self.handler, self.payload, 'https://other.example')[0], 403)

    def test_gemini(self):
        from unittest.mock import patch
        data = {'candidates': [{'content': {'parts': [{'text': 'Проверьте счёт'}]}}]}
        with patch('backend.assistant.api_key', return_value='test-key'), \
                patch('backend.assistant.urlopen', return_value=io.BytesIO(json.dumps(data).encode())) as request:
            self.assertEqual(self.post(self.handler, self.payload), [200, {'answer': 'Проверьте счёт'}])
            sent = request.call_args.args[0]
            self.assertNotIn('test-key', sent.full_url)
            self.assertEqual(sent.get_header('X-goog-api-key'), 'test-key')

    def test_rate_limit(self):
        from unittest.mock import patch
        from urllib.error import HTTPError
        details = {'error': {'details': [{'retryDelay': '8.2s'}]}}
        error = HTTPError('https://example.test', 429, 'busy', {}, io.BytesIO(json.dumps(details).encode()))
        with patch('backend.assistant.api_key', return_value='test-key'), \
                patch('backend.assistant.urlopen', side_effect=error):
            self.assertEqual(self.post(self.handler, self.payload), [429, {'error':'busy','retryAfter':9}])
