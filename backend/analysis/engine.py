"""Calculate rule, Isolation Forest and hybrid scores."""
import math

import numpy as np
import pandas as pd

from .config import DEFAULT_CONFIG, FEATURE_NAMES, FEATURE_CAPS, deep_merge, validate_config
from .csv_loader import validate_transactions
from .features import FeatureExtractor


def half_up(value: float) -> int:
    return math.floor(value + 0.5)


class RiskEngine(FeatureExtractor):
    def __init__(self, config: dict | None = None):
        settings = deep_merge(DEFAULT_CONFIG, config or {})
        validate_config(settings)
        super().__init__(settings)

    def rule_scores(self, features: pd.DataFrame, baseline: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
        weighted = features.copy()
        for name in FEATURE_NAMES:
            weighted[name] *= self.config['feature_multipliers'].get(name, 1.0)
        raw = weighted.sum(axis=1).to_numpy(dtype=float) + baseline
        scoring = self.config['scoring']
        scores = []
        for value in raw:
            if value <= scoring['saturation_start']:
                score = value
            elif value >= scoring['max_raw_for_100']:
                score = 100
            else:
                score = scoring['saturation_start'] + (100 - scoring['saturation_start']) * (1 - math.exp(-(value - scoring['saturation_start']) / scoring['saturation_scale']))
            scores.append(min(100, max(0, half_up(score))))
        return np.array(scores, dtype=int), raw

    def ml_scores(self, frame: pd.DataFrame, features: pd.DataFrame, details: dict) -> tuple[np.ndarray, np.ndarray]:
        try:
            from sklearn.ensemble import IsolationForest
        except ImportError as exc:
            raise RuntimeError('Isolation Forest requires scikit-learn. Install requirements.txt or use --method rules.') from exc
        amount = frame.amount.to_numpy(dtype=float)
        matrix = pd.DataFrame({
            'amount_log': np.log1p(np.maximum(amount, 5000) / 10000),
            'amount_above_40k': np.log1p(np.maximum(amount - 40000, 0) / 40000),
            'amount_above_100k': np.log1p(np.maximum(amount - 100000, 0) / 100000),
            'sender_relative_excess': np.log1p(np.maximum(details['sender_ratio'] - 1, 0)),
            'night': (features.f02_night > 0).astype(int),
        })
        for name in FEATURE_NAMES:
            matrix[name] = np.clip(features[name].to_numpy(dtype=float) / FEATURE_CAPS[name], 0, 1)
        coordination = ['f03_rapid_series', 'f06_incoming_diversity', 'f07_threshold_structuring', 'f08_fixed_second_channel', 'f09_equal_incoming_amount', 'f10_fan_out', 'f11_homogeneous_channel', 'f18_repeated_pair', 'f23_sender_concentration']
        network = ['f04_new_account_transit', 'f05_transit', 'f12_chain', 'f13_gradual_decrease', 'f14_cycle', 'f15_split', 'f16_merge', 'f17_accumulation', 'f20_network_geography', 'f21_atm_terminal']
        matrix['coordination_count'] = (features[coordination] > 0).sum(axis=1)
        matrix['network_count'] = (features[network] > 0).sum(axis=1)
        params = self.config['ml']
        max_samples = params['max_samples']
        if isinstance(max_samples, int):
            max_samples = min(max_samples, len(frame))
        else:
            max_samples = max(1, int(max_samples * len(frame)))
        model = IsolationForest(n_estimators=params['n_estimators'], max_samples=max_samples, contamination=params['contamination'], random_state=params['random_state'], n_jobs=1)
        model.fit(matrix)
        anomaly = -model.score_samples(matrix)
        lo, hi = float(anomaly.min()), float(anomaly.max())
        if hi <= lo:
            calibrated = np.zeros(len(frame))
        elif len(frame) < 20:
            calibrated = 100 * (anomaly - lo) / (hi - lo)
        else:
            quantiles = [0, .50, .75, .80, .83, .84, .85, .90, .95, .99, 1]
            anchors = [0, 3, 10, 15, 20, 70, 75, 80, 88, 97, 100]
            points = np.quantile(anomaly, quantiles)
            unique_points, unique_anchors = [], []
            for point, anchor in zip(points, anchors):
                if not unique_points or point > unique_points[-1]:
                    unique_points.append(point)
                    unique_anchors.append(anchor)
                # For tied anomaly values keep the first (conservative) anchor.
            calibrated = np.interp(anomaly, unique_points, unique_anchors)
        scores = np.floor(np.clip(calibrated, 0, 100) + 0.5).astype(int)
        return scores, anomaly

    def score(self, frame: pd.DataFrame, method: str = 'rules', explain: bool = False, include_level: bool = True) -> pd.DataFrame:
        if method not in ('rules', 'isolation-forest', 'hybrid'):
            raise ValueError('method must be rules, isolation-forest, or hybrid.')
        frame = validate_transactions(frame)
        features, baseline, details = self._extract_features(frame)
        rule, raw = self.rule_scores(features, baseline)
        ml = None
        anomaly = None
        if method in ('isolation-forest', 'hybrid'):
            ml, anomaly = self.ml_scores(frame, features, details)
        if method == 'rules':
            score = rule
        elif method == 'isolation-forest':
            score = ml
        elif method == 'hybrid':
            weight = self.config['ml']['hybrid_rule_weight']
            score = np.floor(np.clip(np.round(weight * rule + (1 - weight) * ml, 12), 0, 100) + 0.5).astype(int)
        else:
            raise ValueError('method must be rules, isolation-forest, or hybrid.')
        output = pd.DataFrame({'transaction_id': frame.transaction_id, 'risk_score': score})
        if include_level or explain:
            output['risk_level'] = [self.level(int(value)) for value in score]
        if explain:
            output['raw_rule_score'] = np.round(raw, 4)
            output['baseline'] = np.round(baseline, 4)
            if ml is not None:
                output['rule_score'] = rule
                output['ml_score'] = ml
                output['isolation_forest_anomaly'] = np.round(anomaly, 8)
            for name in FEATURE_NAMES:
                output[name] = np.round(features[name] * self.config['feature_multipliers'].get(name, 1.0), 4)
        if explain:
            output.attrs['facts'] = dict(details['facts'])
        return output

    def level(self, score: int) -> str:
        for level in self.config['levels']:
            if score <= level['max']:
                return level['name']
        return self.config['levels'][-1]['name']
