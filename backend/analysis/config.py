"""Default thresholds, feature metadata and configuration validation."""
import copy
import json
import math
from pathlib import Path

VERSION = '1.0.0'
REQUIRED_COLUMNS = [
    'transaction_id', 'timestamp', 'sender_account', 'receiver_account', 'amount',
    'channel', 'city', 'sender_account_age_days',
]
FEATURE_NAMES = [
    'f01_amount_anomaly', 'f02_night', 'f03_rapid_series', 'f04_new_account_transit',
    'f05_transit', 'f06_incoming_diversity', 'f07_threshold_structuring',
    'f08_fixed_second_channel', 'f09_equal_incoming_amount', 'f10_fan_out',
    'f11_homogeneous_channel', 'f12_chain', 'f13_gradual_decrease', 'f14_cycle',
    'f15_split', 'f16_merge', 'f17_accumulation', 'f18_repeated_pair',
    'f19_city_switch', 'f20_network_geography', 'f21_atm_terminal',
    'f22_short_sender_history', 'f23_sender_concentration', 'f24_timestamp_coincidence',
]
FEATURE_CAPS = {
    'f01_amount_anomaly': 75, 'f02_night': 10, 'f03_rapid_series': 40,
    'f04_new_account_transit': 18, 'f05_transit': 50, 'f06_incoming_diversity': 26,
    'f07_threshold_structuring': 55, 'f08_fixed_second_channel': 42,
    'f09_equal_incoming_amount': 52, 'f10_fan_out': 34, 'f11_homogeneous_channel': 10,
    'f12_chain': 38, 'f13_gradual_decrease': 22, 'f14_cycle': 45,
    'f15_split': 45, 'f16_merge': 45, 'f17_accumulation': 18,
    'f18_repeated_pair': 8, 'f19_city_switch': 18, 'f20_network_geography': 12,
    'f21_atm_terminal': 16, 'f22_short_sender_history': 11,
    'f23_sender_concentration': 4, 'f24_timestamp_coincidence': 1,
}
DEFAULT_CONFIG = {
    'version': 1,
    'thresholds': {
        'amount_mid': 40000,
        'amount_large': 100000,
        'amount_history_min_ops': 3,
        'amount_absolute_cap': 15.0,
        'amount_absolute_growth': 5.0,
        'amount_relative_base': 10.0,
        'amount_relative_span': 50.0,
        'amount_relative_cap': 60.0,
        'night_start_hour': 0,
        'night_end_hour': 4,
        'rapid_window_minutes': 75,
        'rapid_min_count': 3,
        'incoming_window_hours': 48,
        'incoming_min_distinct': 5,
        'round_thresholds': [50000, 100000, 200000, 500000, 1000000],
        'threshold_tolerance': 0.06,
        'threshold_repeat_window_hours': 24,
        'threshold_repeat_min_count': 3,
        'fixed_min_count': 8,
        'fixed_min_share': 0.8,
        'equal_window_hours': 48,
        'equal_min_senders': 4,
        'transit_window_minutes': 360,
        'transit_min_amount': 20000,
        'transit_ratio_min': 0.75,
        'transit_ratio_max': 1.08,
        'chain_window_minutes': 120,
        'chain_min_amount': 75000,
        'chain_min_edges': 3,
        'chain_max_edges': 6,
        'cycle_window_minutes': 360,
        'cycle_total_hours': 12,
        'cycle_min_amount': 50000,
        'cycle_max_edges': 6,
        'split_window_minutes': 120,
        'split_min_amount': 100000,
        'split_min_recipients': 2,
        'merge_window_minutes': 60,
        'merge_min_senders': 3,
        'merge_min_each': 50000,
        'merge_min_total': 150000,
        'accumulation_min_total': 500000,
        'accumulation_min_count': 3,
        'accumulation_max_out_ratio': 0.30,
        'new_account_max_age': 30,
        'receiver_age_inference_days': 14,
        'short_history_max_count': 3,
        'city_switch_window_minutes': 120,
        'pair_repeat_min_count': 3,
    },
    'feature_multipliers': {name: 1.0 for name in FEATURE_NAMES},
    'scoring': {
        'baseline_enabled': True,
        'saturation_start': 70,
        'saturation_scale': 42,
        'max_raw_for_100': 220,
    },
    'levels': [
        {'max': 29, 'name': 'low'},
        {'max': 59, 'name': 'medium'},
        {'max': 79, 'name': 'high'},
        {'max': 100, 'name': 'critical'},
    ],
    'ml': {
        'n_estimators': 1000,
        'max_samples': 128,
        'random_state': 42,
        'contamination': 'auto',
        'hybrid_rule_weight': 0.65,
    },
}


def deep_merge(base: dict, override: dict) -> dict:
    result = copy.deepcopy(base)
    for key, value in override.items():
        if isinstance(value, dict) and isinstance(result.get(key), dict):
            result[key] = deep_merge(result[key], value)
        else:
            result[key] = copy.deepcopy(value)
    return result


def load_config(path: str | None) -> dict:
    if not path:
        return copy.deepcopy(DEFAULT_CONFIG)
    with open(path, encoding='utf-8-sig') as handle:
        override = json.load(handle)
    if not isinstance(override, dict):
        raise ValueError('Config must be a JSON object.')
    cfg = deep_merge(DEFAULT_CONFIG, override)
    validate_config(cfg)
    return cfg


def validate_config(cfg: dict) -> None:
    def number(value):
        return isinstance(value, (int, float)) and not isinstance(value, bool) and math.isfinite(value)

    def positive_integer(value):
        return isinstance(value, int) and not isinstance(value, bool) and value >= 1

    if cfg.get('version') != 1:
        raise ValueError('Only configuration version 1 is supported.')
    for section in ['thresholds', 'scoring', 'ml']:
        if not isinstance(cfg.get(section), dict):
            raise ValueError(f'{section} must be an object.')
        unknown = set(cfg[section]) - set(DEFAULT_CONFIG[section])
        if unknown:
            raise ValueError(f'Unknown {section} keys: ' + ', '.join(sorted(unknown)))
    if not isinstance(cfg.get('feature_multipliers'), dict):
        raise ValueError('feature_multipliers must be an object.')
    unknown = set(cfg['feature_multipliers']) - set(FEATURE_NAMES)
    if unknown:
        raise ValueError('Unknown feature multipliers: ' + ', '.join(sorted(unknown)))
    for name in FEATURE_NAMES:
        value = cfg['feature_multipliers'].get(name, 1.0)
        if not number(value) or value < 0:
            raise ValueError(f'Feature multiplier must be a non-negative finite number: {name}')
    t = cfg['thresholds']
    monetary = {'amount_mid', 'amount_large', 'transit_min_amount', 'chain_min_amount', 'cycle_min_amount', 'split_min_amount', 'merge_min_each', 'merge_min_total', 'accumulation_min_total'}
    for name, default in DEFAULT_CONFIG['thresholds'].items():
        value = t[name]
        if name == 'round_thresholds':
            if not isinstance(value, list) or not value or not all(number(x) and x > 0 for x in value):
                raise ValueError('round_thresholds must be a non-empty list of positive numbers.')
        elif name in ['night_start_hour', 'night_end_hour']:
            if not isinstance(value, int) or isinstance(value, bool) or not 0 <= value <= 23:
                raise ValueError(f'{name} must be an integer between 0 and 23.')
        elif isinstance(default, int) and name not in monetary:
            if not positive_integer(value):
                raise ValueError(f'{name} must be a positive integer.')
        elif not number(value) or value <= 0:
            raise ValueError(f'{name} must be a positive finite number.')
    if t['amount_mid'] >= t['amount_large']:
        raise ValueError('amount_mid must be less than amount_large.')
    if t['threshold_tolerance'] >= 1 or t['fixed_min_share'] > 1 or t['accumulation_max_out_ratio'] > 1:
        raise ValueError('threshold_tolerance must be below 1; fixed_min_share and accumulation_max_out_ratio must not exceed 1.')
    if t['transit_ratio_min'] >= t['transit_ratio_max']:
        raise ValueError('transit_ratio_min must be less than transit_ratio_max.')
    for name in ['chain_min_edges', 'chain_max_edges', 'cycle_max_edges']:
        if t[name] < 3:
            raise ValueError(f'{name} must be at least 3.')
    if t['chain_min_edges'] > t['chain_max_edges']:
        raise ValueError('chain_min_edges must not exceed chain_max_edges.')
    if t['split_min_recipients'] < 2 or t['split_min_recipients'] > 8:
        raise ValueError('split_min_recipients must be between 2 and 8.')
    if t['merge_min_senders'] < 2 or t['merge_min_total'] < t['merge_min_each']:
        raise ValueError('merge_min_senders must be at least 2 and merge_min_total must not be below merge_min_each.')
    scoring = cfg['scoring']
    if not isinstance(scoring['baseline_enabled'], bool):
        raise ValueError('scoring.baseline_enabled must be true or false.')
    if not number(scoring['saturation_scale']) or scoring['saturation_scale'] <= 0:
        raise ValueError('scoring.saturation_scale must be positive.')
    if not number(scoring['saturation_start']) or not 0 <= scoring['saturation_start'] <= 100:
        raise ValueError('scoring.saturation_start must be between 0 and 100.')
    if not number(scoring['max_raw_for_100']) or scoring['max_raw_for_100'] <= scoring['saturation_start']:
        raise ValueError('scoring.max_raw_for_100 must exceed saturation_start.')
    ml = cfg['ml']
    if not number(ml['hybrid_rule_weight']) or not 0 <= ml['hybrid_rule_weight'] <= 1:
        raise ValueError('ml.hybrid_rule_weight must be between 0 and 1.')
    if not positive_integer(ml['n_estimators']):
        raise ValueError('ml.n_estimators must be a positive integer.')
    if not (positive_integer(ml['max_samples']) or (isinstance(ml['max_samples'], float) and 0 < ml['max_samples'] <= 1)):
        raise ValueError('ml.max_samples must be a positive integer or a fraction in (0, 1].')
    if not isinstance(ml['random_state'], int) or isinstance(ml['random_state'], bool) or not 0 <= ml['random_state'] <= 2**32 - 1:
        raise ValueError('ml.random_state must be an integer between 0 and 4294967295.')
    if ml['contamination'] != 'auto' and (not number(ml['contamination']) or not 0 < ml['contamination'] <= 0.5):
        raise ValueError('ml.contamination must be auto or a number in (0, 0.5].')
    levels = cfg['levels']
    if not isinstance(levels, list) or not levels:
        raise ValueError('levels must be a non-empty list.')
    if not all(isinstance(x, dict) and isinstance(x.get('max'), int) and not isinstance(x['max'], bool) and 0 <= x['max'] <= 100 and isinstance(x.get('name'), str) and x['name'].strip() for x in levels):
        raise ValueError('Each level must have an integer max from 0 to 100 and a non-empty name.')
    maxima = [x['max'] for x in levels]
    if maxima != sorted(set(maxima)) or maxima[-1] != 100 or len({x['name'] for x in levels}) != len(levels):
        raise ValueError('levels must have distinct ascending maxima, unique names and end at max=100.')
