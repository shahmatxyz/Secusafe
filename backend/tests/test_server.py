import csv
import unittest
from pathlib import Path
from analysis.risk import TRACE_CONFIG, RiskEngine, analyze, LABELS, FEATURE_NAMES


class RiskIntegration(unittest.TestCase):
    def setUp(self):
        with (Path(__file__).with_name('example.csv')).open(encoding='utf-8-sig') as f:
            self.rows = list(csv.reader(f))[1:]

    def test_results(self):
        self.assertEqual(set(FEATURE_NAMES), set(LABELS))
        results = analyze(self.rows)
        self.assertEqual(set(results), {row[0] for row in self.rows})
        for item in results.values():
            self.assertIn(item['score'], range(101))
            expected = int(0.65 * item['rules'] + 0.35 * item['ml'] + 0.5)
            self.assertEqual(item['score'], expected)
            self.assertIn(item['ml'], range(101))
            points = [reason['points'] for reason in item['reasons']]
            self.assertTrue(all(v > 0 for v in points))
            self.assertEqual(points, sorted(points, reverse=True))
            self.assertIn(item['level'], ['Низкий','Средний','Высокий'])
        self.assertTrue(results['EX001']['reasons'])

    def test_trace_levels(self):
        engine = RiskEngine(TRACE_CONFIG)
        self.assertEqual([engine.level(n) for n in (0,39,40,69,70,100)],
                         ['low','low','medium','medium','high','high'])

    def test_duplicates(self):
        with self.assertRaisesRegex(ValueError, 'Duplicate'):
            analyze(self.rows * 2)

    def test_no_external_score(self):
        with self.assertRaises(ValueError):
            analyze([self.rows[0] + ['100']])
