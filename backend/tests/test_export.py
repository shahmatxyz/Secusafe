from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from analysis.export import export_results


class ExportTests(unittest.TestCase):
    def test_reference_scores(self):
        root = Path(__file__).resolve().parents[2]
        with TemporaryDirectory() as directory:
            output = Path(directory) / 'results.csv'
            export_results(root / 'data/transactions.csv', output)
            self.assertEqual(output.read_text(), (root / 'results.csv').read_text())

    def test_reject_overwrite(self):
        with TemporaryDirectory() as directory:
            source = Path(directory) / 'transactions.csv'
            with self.assertRaises(ValueError):
                export_results(source, source)
