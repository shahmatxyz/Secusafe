from datetime import datetime, timedelta
from pathlib import Path
import unittest

from analysis import DEFAULT_CONFIG, FEATURE_NAMES, load_transactions
from analysis.features import FeatureExtractor, window_groups


class FeatureTests(unittest.TestCase):
    def test_window_includes_exact_endpoint(self):
        times = [datetime(2026, 1, 1) + timedelta(seconds=t) for t in (0, 60, 121)]
        self.assertEqual(window_groups([0, 1, 2], times, 1), [[0, 1]])

    def test_feature_contract(self):
        frame = load_transactions(Path(__file__).with_name('example.csv'))
        features, baseline, _ = FeatureExtractor(DEFAULT_CONFIG).extract_features(frame)
        self.assertEqual(list(features), FEATURE_NAMES)
        self.assertEqual(len(baseline), len(frame))
        self.assertTrue((features >= 0).all().all())
