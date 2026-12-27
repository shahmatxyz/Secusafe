"""Synthetic checks for the balance between amount size, sender history and context.

All rows are invented for these tests. No row is taken from the organiser CSV and
no real account is referenced. Labels below describe only the intent of each
synthetic scenario; they are not fraud ground truth.
"""
import random
import time
import unittest
from datetime import datetime, timedelta

import pandas as pd

from analysis import FEATURE_CAPS, REQUIRED_COLUMNS, RiskEngine
from analysis.risk import TRACE_CONFIG, amount_label, analyze

BASE = datetime(2026, 11, 1, 10, 0, 0)
CITIES = ['Алматы', 'Астана', 'Шымкент', 'Актобе']
CHANNELS = ['card', 'mobile', 'web', 'atm']


def row(identifier, sender, receiver, amount, minute=0, channel='card', city='Алматы', age=500, day=1):
    return {
        'transaction_id': identifier,
        'timestamp': (BASE + timedelta(days=day - 1, minutes=minute)).isoformat(sep=' '),
        'sender_account': sender, 'receiver_account': receiver, 'amount': amount,
        'channel': channel, 'city': city, 'sender_account_age_days': age,
    }


def frame(rows):
    return pd.DataFrame(rows, columns=REQUIRED_COLUMNS)


def indexed(result):
    return result.set_index('transaction_id')


def records(rows):
    return [[str(item[column]) for column in REQUIRED_COLUMNS] for item in rows]


def f01_facts(result, position):
    return result.attrs['facts'][position]['f01']


class AmountBalanceTests(unittest.TestCase):
    def setUp(self):
        self.engine = RiskEngine(TRACE_CONFIG)

    def test_regular_large_transfers_are_not_high_by_size_alone(self):
        rows = [row(f'R{i}', 'S', f'D{i}', 300000 + i * 5000, day=i + 1) for i in range(6)]
        rules = indexed(self.engine.score(frame(rows), method='rules', explain=True))
        self.assertTrue((rules.risk_score < 40).all(), rules.risk_score.tolist())
        self.assertTrue((rules.f01_amount_anomaly == 15).all())
        for i in range(6):
            facts = f01_facts(rules, i)
            self.assertTrue(facts[2], 'history is available for a repeated sender')
            self.assertEqual(facts[5], 0.0, 'repeated similar amounts are not a deviation')
        hybrid = indexed(self.engine.score(frame(rows), method='hybrid'))
        self.assertTrue((hybrid.risk_score < 40).all(), hybrid.risk_score.tolist())

    def test_regular_large_transfers_stay_low_in_mixed_file_even_if_ml_flags_amount(self):
        rng = random.Random(7)
        rows = [
            row(f'N{i}', f'S{i % 40}', f'T{i % 50}', rng.choice([1000, 5000, 12000, 30000]),
                minute=rng.randrange(0, 600), day=rng.randrange(1, 8))
            for i in range(150)
        ]
        rows += [row(f'L{i}', 'BIG', f'D{i}', 300000, day=i + 1) for i in range(6)]
        hybrid = indexed(self.engine.score(frame(rows), method='hybrid', explain=True))
        large = hybrid.loc[[f'L{i}' for i in range(6)]]
        self.assertTrue((large.risk_score < 40).all(), large.risk_score.tolist())
        # The model may still react to the amount; the 10% weight must not turn
        # that reaction into a high hybrid score.
        self.assertTrue((large.ml_score > 0).any())

    def test_large_amount_above_available_history_is_reported(self):
        rows = [row(f'N{i}', 'S', f'D{i}', 10000, day=i + 1) for i in range(6)]
        rows.append(row('BIG', 'S', 'DX', 600000, day=10))
        rules = indexed(self.engine.score(frame(rows), method='rules', explain=True))
        self.assertGreaterEqual(rules.loc['BIG', 'risk_score'], 40)
        self.assertGreater(rules.loc['BIG', 'risk_score'], rules.loc['N0', 'risk_score'])
        facts = f01_facts(rules, 6)
        self.assertTrue(facts[2])
        self.assertGreater(facts[5], 0.0)
        analysis = analyze(records(rows))
        reason = next(item for item in analysis['BIG']['reasons'] if item['code'] == 'f01')
        self.assertEqual(reason['label'], 'Сумма существенно выше доступной истории отправителя')

    def test_large_unusual_amount_with_network_context_can_be_high(self):
        rows = [
            row('C0', 'A', 'B', 500000, minute=0, city='Алматы'),
            row('C1', 'B', 'C', 480000, minute=20, city='Астана', age=10),
            row('C2', 'C', 'D', 460000, minute=40, city='Шымкент', age=9),
        ]
        rules = indexed(self.engine.score(frame(rows), method='rules', explain=True))
        self.assertTrue((rules.risk_score >= 70).all(), rules.risk_score.tolist())
        self.assertTrue((rules.f12_chain > 0).all())
        self.assertTrue((rules.f05_transit > 0).all())
        self.assertEqual(rules.loc['C0', 'f01_amount_anomaly'], 15.0)

    def test_insufficient_history_is_not_claimed_as_above_usual(self):
        rows = [row('N', 'S', 'D', 10000, day=1), row('BIG', 'S', 'DX', 4200000, day=2)]
        rules = indexed(self.engine.score(frame(rows), method='rules', explain=True))
        self.assertEqual(rules.loc['BIG', 'f01_amount_anomaly'], 15.0)
        facts = f01_facts(rules, 1)
        self.assertFalse(facts[2])
        self.assertEqual(facts[5], 0.0)
        self.assertLess(rules.loc['BIG', 'risk_score'], 40)
        analysis = analyze(records(rows))
        reason = next(item for item in analysis['BIG']['reasons'] if item['code'] == 'f01')
        self.assertEqual(reason['label'], 'Крупная сумма; мало данных для сравнения с историей')
        self.assertEqual(amount_label(facts), reason['label'])

    def test_small_amount_chain_context_still_raises_risk(self):
        rows = [
            row('E0', 'A', 'B', 80000, minute=0),
            row('E1', 'B', 'C', 78000, minute=15),
            row('E2', 'C', 'D', 76000, minute=30),
        ]
        rules = indexed(self.engine.score(frame(rows), method='rules', explain=True))
        self.assertTrue((rules.risk_score >= 70).all(), rules.risk_score.tolist())
        self.assertTrue((rules.f12_chain > 0).all())
        self.assertTrue((rules.f01_amount_anomaly < 10).all())

    def test_ordinary_quick_series_is_not_high(self):
        rows = [row(f'F{i}', 'S', f'D{i}', 5000, minute=i) for i in range(4)]
        rules = indexed(self.engine.score(frame(rows), method='rules', explain=True))
        self.assertTrue((rules.risk_score < 40).all(), rules.risk_score.tolist())

    def test_bounds_reproducibility_and_row_permutation(self):
        rng = random.Random(11)
        rows = [
            row(f'P{i}', f'S{i % 9}', f'D{i % 7}', rng.choice([1000, 10000, 45000, 120000, 300000]),
                minute=i, day=1)
            for i in range(40)
        ]
        first = self.engine.score(frame(rows), method='rules', explain=True)
        second = self.engine.score(frame(rows), method='rules', explain=True)
        pd.testing.assert_frame_equal(first, second)
        order = list(rng.sample(range(len(rows)), len(rows)))
        permuted = frame(rows).iloc[order].reset_index(drop=True)
        actual = self.engine.score(permuted, method='rules', explain=True)
        pd.testing.assert_frame_equal(indexed(first).sort_index(), indexed(actual).sort_index())
        hybrid_first = indexed(self.engine.score(frame(rows), method='hybrid')).sort_index()
        hybrid_actual = indexed(self.engine.score(permuted, method='hybrid')).sort_index()
        pd.testing.assert_frame_equal(hybrid_first, hybrid_actual)
        self.assertTrue(first.risk_score.between(0, 100).all())
        self.assertTrue(pd.api.types.is_integer_dtype(first.risk_score))
        self.assertEqual(set(first.transaction_id), {item['transaction_id'] for item in rows})

    def test_extreme_amounts_stay_within_feature_cap(self):
        rows = [
            row('tiny', 'A', 'B', 0.01, day=1),
            row('huge', 'C', 'D', 10 ** 12, day=2),
        ]
        rules = indexed(self.engine.score(frame(rows), method='rules', explain=True))
        self.assertTrue(rules.f01_amount_anomaly.between(0, FEATURE_CAPS['f01_amount_anomaly']).all())
        self.assertTrue(rules.risk_score.between(0, 100).all())

    def test_web_profile_keeps_90_10_weights_and_levels(self):
        self.assertEqual(TRACE_CONFIG['ml']['hybrid_rule_weight'], 0.90)
        engine = RiskEngine(TRACE_CONFIG)
        self.assertEqual([engine.level(value) for value in (0, 39, 40, 69, 70, 100)],
                         ['low', 'low', 'medium', 'medium', 'high', 'high'])

    def test_synthetic_thousand_mix_runtime_distribution_and_labels(self):
        rows, labels = build_thousand_row_mix()
        self.assertEqual(len(rows), 1000)
        self.assertEqual(len({item['transaction_id'] for item in rows}), 1000)
        started = time.perf_counter()
        result = self.engine.score(frame(rows), method='hybrid', explain=True)
        elapsed = time.perf_counter() - started
        self.assertLess(elapsed, 60.0, f'1000 rows took {elapsed:.1f}s')
        self.assertTrue(result.risk_score.between(0, 100).all())
        self.assertTrue(pd.api.types.is_integer_dtype(result.risk_score))
        scores = indexed(result)
        normal = [key for key, label in labels.items() if label == 'normal']
        review = [key for key, label in labels.items() if label == 'review']
        insufficient = [key for key, label in labels.items() if label == 'insufficient']
        regular_large = [key for key in normal if key.startswith('RL')]
        normal_high = sum(scores.loc[key, 'risk_score'] >= 70 for key in normal)
        review_flagged = sum(scores.loc[key, 'risk_score'] >= 40 for key in review)
        review_high = sum(scores.loc[key, 'risk_score'] >= 70 for key in review)
        regular_mean = scores.loc[regular_large, 'risk_score'].mean()
        review_mean = scores.loc[review, 'risk_score'].mean()
        print(f'\n[synthetic-1000] time={elapsed:.2f}s normal={len(normal)} review={len(review)} '
              f'normal_high={normal_high} review_flagged={review_flagged} review_high={review_high} '
              f'regular_large_mean={regular_mean:.1f} review_mean={review_mean:.1f}')
        self.assertLess(regular_mean, 40.0, 'regular large transfers must not be high by size')
        self.assertGreater(review_mean, regular_mean, 'review scenarios must outrank regular large ones')
        self.assertGreaterEqual(review_flagged / len(review), 0.8)
        self.assertLessEqual(normal_high / len(normal), 0.10)
        for key in review:
            if key.startswith('CH') or key.startswith('SC'):
                self.assertGreater(scores.loc[key, 'f12_chain'], 0.0, key)
        for key in insufficient:
            facts = result.attrs['facts'][list(result.transaction_id).index(key)]['f01']
            self.assertFalse(facts[2], f'{key} must not claim a reliable history comparison')
            self.assertLess(scores.loc[key, 'risk_score'], 40, key)


def build_thousand_row_mix():
    """Deterministic invented mix: ordinary background plus labelled edge scenarios."""
    rng = random.Random(20261127)
    rows = []
    labels = {}

    def add(item, label):
        rows.append(item)
        labels[item['transaction_id']] = label

    for i in range(957):
        add(row(f'B{i:04d}', f'S{i % 120:03d}', f'C{rng.randrange(150):03d}',
                rng.choice([1000, 2000, 5000, 8000, 12000, 20000, 30000]),
                minute=rng.randrange(0, 1440), day=rng.randrange(1, 31),
                channel=rng.choice(CHANNELS), city=rng.choice(CITIES), age=rng.randrange(100, 900)), 'normal')

    for group in range(2):
        sender = f'RL{group}'
        for i in range(6):
            add(row(f'RL{group}{i}', sender, f'RD{group}{i}', rng.randrange(250000, 350001, 1000),
                    day=i + 1), 'normal')

    for group in range(2):
        sender = f'UL{group}'
        for i in range(6):
            add(row(f'UL{group}{i}', sender, f'UD{group}{i}', rng.randrange(8000, 15001),
                    day=i + 1), 'normal')
        add(row(f'UL{group}BIG', sender, f'UD{group}X', rng.randrange(500000, 800001, 1000),
                day=10), 'review')

    chain = [('CHA0', 'CA', 'CB', 400000, 0, 'Алматы', 12),
             ('CHA1', 'CB', 'CC', 390000, 20, 'Астана', 11),
             ('CHA2', 'CC', 'CD', 380000, 40, 'Шымкент', 10),
             ('CHA3', 'CD', 'CE', 370000, 60, 'Актобе', 9)]
    for identifier, sender, receiver, amount, minute, city, age in chain:
        add(row(identifier, sender, receiver, amount, minute=minute, city=city, age=age), 'review')

    small_chain = [('SC0', 'SA', 'SB', 80000, 0), ('SC1', 'SB', 'SC', 78000, 15), ('SC2', 'SC', 'SD', 76000, 30)]
    for identifier, sender, receiver, amount, minute in small_chain:
        add(row(identifier, sender, receiver, amount, minute=minute), 'review')

    add(row('IF0N', 'IF0', 'IFD0', 10000, day=1), 'insufficient')
    add(row('IF0BIG', 'IF0', 'IFDX', 4200000, day=2), 'insufficient')
    add(row('IF1N0', 'IF1', 'IFD1', 9000, day=1), 'insufficient')
    add(row('IF1N1', 'IF1', 'IFD2', 11000, day=2), 'insufficient')
    add(row('IF1BIG', 'IF1', 'IFDX', 3500000, day=3), 'insufficient')

    for i in range(5):
        add(row(f'QS{i}', 'QS', f'QD{i}', 5000, minute=i * 2), 'normal')

    return rows, labels


if __name__ == '__main__':
    unittest.main()
