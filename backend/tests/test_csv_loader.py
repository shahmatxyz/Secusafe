from pathlib import Path
import unittest

from analysis.csv_loader import load_transactions, validate_transactions


class CsvTests(unittest.TestCase):
    def setUp(self):
        self.frame = load_transactions(Path(__file__).with_name('example.csv'))

    def test_missing_field(self):
        with self.assertRaisesRegex(ValueError, 'sender_account'):
            validate_transactions(self.frame.drop(columns=['sender_account']))

    def test_invalid_amount(self):
        self.frame.loc[0, 'amount'] = 0
        with self.assertRaisesRegex(ValueError, 'amount'):
            validate_transactions(self.frame)
