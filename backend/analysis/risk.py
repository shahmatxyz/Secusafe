import pandas as pd
from . import RiskEngine, REQUIRED_COLUMNS, FEATURE_NAMES

LEVELS = {'low': 'Низкий', 'medium': 'Средний', 'high': 'Высокий'}
TRACE_CONFIG = {'ml': {'hybrid_rule_weight': 0.90}, 'levels': [
    {'max': 39, 'name': 'low'},
    {'max': 69, 'name': 'medium'},
    {'max': 100, 'name': 'high'},
]}
LABELS = {
    'f01_amount_anomaly': 'Необычная сумма',
    'f02_night': 'Ночной перевод',
    'f03_rapid_series': 'Быстрые отправки',
    'f04_new_account_transit': 'Новый счёт',
    'f05_transit': 'Быстрый перевод поступивших денег',
    'f06_incoming_diversity': 'Много отправителей',
    'f07_threshold_structuring': 'Сумма чуть ниже порога',
    'f08_fixed_second_channel': 'Совпадают секунда и канал',
    'f09_equal_incoming_amount': 'Одинаковые поступления',
    'f10_fan_out': 'Много получателей',
    'f11_homogeneous_channel': 'Один канал в серии',
    'f12_chain': 'Цепочка переводов',
    'f13_gradual_decrease': 'Суммы уменьшаются',
    'f14_cycle': 'Возврат на исходный счёт',
    'f15_split': 'Разделение суммы',
    'f16_merge': 'Крупные поступления на один счёт',
    'f17_accumulation': 'Накопление средств',
    'f18_repeated_pair': 'Повторные переводы',
    'f19_city_switch': 'Быстрая смена города',
    'f20_network_geography': 'Разные города',
    'f21_atm_terminal': 'Операция через банкомат',
    'f22_short_sender_history': 'Мало данных об отправителе',
    'f23_sender_concentration': 'Один основной отправитель',
    'f24_timestamp_coincidence': 'Одновременные операции',
}


def amount_label(facts):
    """Choose an honest wording for the amount feature from its supporting facts."""
    ratio, count, enough, threshold, absolute, relative = (list(facts) + [None, 0, False, 0, 0, 0])[:6]
    if enough and relative > 0:
        return 'Сумма существенно выше доступной истории отправителя'
    if not enough:
        return 'Крупная сумма; мало данных для сравнения с историей'
    return 'Крупная сумма'


def analyze(records):
    if not isinstance(records, list) or not all(
        isinstance(row, list) and len(row) == len(REQUIRED_COLUMNS)
        and all(isinstance(v, str) for v in row) for row in records
    ):
        raise ValueError('Ожидаются восемь полей в каждой строке.')
    frame = pd.DataFrame(records, columns=REQUIRED_COLUMNS)
    result = RiskEngine(TRACE_CONFIG).score(frame, method='hybrid', explain=True)
    facts = result.attrs['facts']
    analysis = {}
    for i, entry in enumerate(result.to_dict('records')):
        strongest = sorted(FEATURE_NAMES, key=entry.get, reverse=True)
        reasons = []
        for k in strongest:
            if entry[k] <= 0:
                continue
            label = amount_label(facts[i][k[:3]]) if k == 'f01_amount_anomaly' else LABELS[k]
            reasons.append({'label': label, 'code': k[:3], 'points': entry[k],
                            'facts': [v.item() if hasattr(v, 'item') else v for v in facts[i][k[:3]]]})
        analysis[entry['transaction_id']] = {
            'score': entry['risk_score'],
            'rules': entry['rule_score'],
            'ml': entry['ml_score'],
            'level': LEVELS[entry['risk_level']],
            'raw': entry['raw_rule_score'],
            'reasons': reasons,
        }
    return analysis
