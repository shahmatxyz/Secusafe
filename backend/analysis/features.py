"""Extract transaction signals and their supporting observations."""
from collections import Counter, defaultdict
import math

import numpy as np
import pandas as pd

from .config import FEATURE_CAPS, FEATURE_NAMES
from .csv_loader import validate_transactions


def clip(value: float, low: float = 0.0, high: float = 1.0) -> float:
    return min(high, max(low, value))


def set_max(values: np.ndarray, index: int, value: float) -> None:
    if value > values[index]:
        values[index] = value


def window_groups(indices: list[int], times: list[pd.Timestamp], minutes: float, min_size: int = 2):
    """All maximal rolling windows; indices must be time-sorted."""
    groups = []
    right = 0
    for left in range(len(indices)):
        if right < left:
            right = left
        while right < len(indices) and (times[indices[right]] - times[indices[left]]).total_seconds() <= minutes * 60:
            right += 1
        if right - left >= min_size:
            group = indices[left:right]
            if not groups or group[-1] != groups[-1][-1]:
                groups.append(group)
    return groups


def maximal_groups(groups, times=None):
    unique = sorted({tuple(group) for group in groups}, key=lambda g: (-len(g), g))
    result = []
    for group in unique:
        members = set(group)
        if not any(members.issubset(existing) for existing in result):
            result.append(members)
    # Keep the chronological order of each window. Sorting by row index would
    # make spans and scores depend on the input row order.
    if times is None:
        return [sorted(group) for group in result]
    return [sorted(group, key=lambda i: (times[i], i)) for group in result]


class FeatureExtractor:
    def __init__(self, config):
        self.config = config
        self.thresholds = config['thresholds']

    @staticmethod
    def _sender_ratios(frame: pd.DataFrame) -> np.ndarray:
        outgoing = defaultdict(list)
        amounts = frame.amount.to_numpy(dtype=float)
        senders = frame.sender_account.tolist()
        for i, sender in enumerate(senders):
            outgoing[sender].append(i)
        ratios = np.ones(len(frame), dtype=float)
        for i, sender in enumerate(senders):
            other = [amounts[j] for j in outgoing[sender] if j != i]
            if not other:
                continue
            median = float(np.median(other))
            if len(other) >= 3:
                low = [value for value in other if value < median * 0.35]
                if len(low) >= 3 and len(low) >= 0.35 * len(other):
                    median = float(np.median(low))
            ratios[i] = amounts[i] / max(1000.0, median)
        return ratios

    def extract_features(self, frame: pd.DataFrame) -> tuple[pd.DataFrame, np.ndarray, dict]:
        return self._extract_features(validate_transactions(frame))

    def _extract_features(self, frame: pd.DataFrame) -> tuple[pd.DataFrame, np.ndarray, dict]:
        n = len(frame)
        times = frame.timestamp.tolist()
        amounts = frame.amount.to_numpy(dtype=float)
        senders = frame.sender_account.tolist()
        receivers = frame.receiver_account.tolist()
        channels = frame.channel.tolist()
        cities = frame.city.tolist()
        ages = frame.sender_account_age_days.to_numpy(dtype=float, na_value=np.nan)
        seconds = frame.timestamp.dt.second.to_numpy(dtype=int)
        hours = frame.timestamp.dt.hour.to_numpy(dtype=int)
        order = sorted(range(n), key=lambda i: (times[i], i))

        outgoing = defaultdict(list)
        incoming = defaultdict(list)
        related = defaultdict(list)
        pairs = defaultdict(list)
        for i in order:
            outgoing[senders[i]].append(i)
            incoming[receivers[i]].append(i)
            related[senders[i]].append(i)
            related[receivers[i]].append(i)
            pairs[(senders[i], receivers[i])].append(i)

        f = {name: np.zeros(n, dtype=float) for name in FEATURE_NAMES}
        facts = defaultdict(dict)

        def record(name, index, value, context):
            # Keep the evidence for the same window that won the score comparison.
            if value > f[name][index]:
                facts[index][name[:3]] = context
                set_max(f[name], index, value)

        cfg = self.thresholds
        ratios = self._sender_ratios(frame)
        baseline = 0.4 + 4.1 * (1 - np.exp(-amounts / 16000)) if self.config['scoring']['baseline_enabled'] else np.zeros(n)

        def is_night(hour):
            start, end = cfg['night_start_hour'], cfg['night_end_hour']
            return start <= hour <= end if start <= end else hour >= start or hour <= end

        def age_at(account, at):
            if account not in outgoing:
                return None
            nearest = min(outgoing[account], key=lambda j: abs((times[j] - at).total_seconds()))
            if abs((times[nearest] - at).total_seconds()) > cfg['receiver_age_inference_days'] * 86400:
                return None
            if not np.isfinite(ages[nearest]):
                return None
            return ages[nearest] + (at - times[nearest]).days

        # 1. Absolute size and deviation from the sender's available history.
        # The absolute part alone is bounded, so a large but regular transfer
        # cannot reach a high rule score by its size. The comparison with the
        # sender's other operations in the file is reported only when there is
        # enough history; otherwise the explanation says so instead of claiming
        # that the amount is above the usual level.
        for i, amount in enumerate(amounts):
            absolute = 0.0
            if amount >= cfg['amount_mid']:
                if amount < cfg['amount_large']:
                    absolute = 10 * (amount - cfg['amount_mid']) / max(1, cfg['amount_large'] - cfg['amount_mid'])
                else:
                    absolute = min(cfg['amount_absolute_cap'], 10 + cfg['amount_absolute_growth'] * math.log2(amount / cfg['amount_large']))
            other = [amounts[j] for j in outgoing[senders[i]] if j != i]
            enough = len(other) >= cfg['amount_history_min_ops']
            relative = 0.0
            if enough and ratios[i] > 2:
                strength = min(1.0, math.log2(ratios[i] / 2) / math.log2(100))
                confidence = min(1.0, (len(other) - 1) / 5)
                relative = min(cfg['amount_relative_cap'], cfg['amount_relative_base'] + cfg['amount_relative_span'] * strength) * confidence
            f['f01_amount_anomaly'][i] = absolute + relative
            facts[i]['f01'] = (round(ratios[i], 4) if other else None, len(other), enough, cfg['amount_mid'], round(absolute, 4), round(relative, 4))

        # 2. Night operation; isolated low amounts remain low risk.
        for i in range(n):
            if is_night(hours[i]):
                f['f02_night'][i] = 8 + 2 * (1 - math.exp(-amounts[i] / 25000))
                facts[i]['f02'] = (times[i].strftime("%H:%M:%S"),)

        # 8. Fixed second + channel across an account (not a global timestamp coincidence).
        fixed_accounts = {}
        for account, indices in related.items():
            if len(indices) < cfg['fixed_min_count']:
                continue
            counts = Counter((seconds[i], channels[i]) for i in indices if pd.notna(channels[i]))
            if not counts:
                continue
            (second, channel), count = counts.most_common(1)[0]
            share = count / len(indices)
            if count >= cfg['fixed_min_count'] and share >= cfg['fixed_min_share']:
                fixed_accounts[account] = (second, channel, count, len(indices))
                for i in indices:
                    if (seconds[i], channels[i]) == (second, channel):
                        f['f08_fixed_second_channel'][i] = 42 * clip((count - 5) / 6) * clip((share - 0.55) / 0.45)
                        facts[i]['f08'] = (account, count, len(indices), channel, second)

        # 9. Exact equal incoming amount from many distinct senders.
        for account, indices in incoming.items():
            for group in window_groups(indices, times, cfg['equal_window_hours'] * 60, cfg['equal_min_senders']):
                by_amount = defaultdict(list)
                for i in group:
                    by_amount[amounts[i]].append(i)
                for value, equal in by_amount.items():
                    distinct = len({senders[i] for i in equal})
                    if distinct < cfg['equal_min_senders']:
                        continue
                    span = (times[equal[-1]] - times[equal[0]]).total_seconds() / 3600
                    strength = min(52.0, 22 + 2.6 * (distinct - 4) + 4 * math.exp(-span / 36) + (4 if distinct >= 10 else 0))
                    for i in equal:
                        record('f09_equal_incoming_amount', i, strength, (distinct, value))

        # 3, 10, 11. Rapid outgoing activity, distinct fan, and homogeneous channel only in anomalous groups.
        for account, indices in outgoing.items():
            groups = maximal_groups([g for g in window_groups(indices, times, cfg['rapid_window_minutes'], cfg['rapid_min_count'])], times)
            for group in groups:
                if len(group) < cfg['rapid_min_count']:
                    continue
                distinct = len({receivers[i] for i in group})
                span = (times[group[-1]] - times[group[0]]).total_seconds() / 60
                density = math.exp(-span / 110)
                series = (8 + 6 * min(3, len(group) - 3) + 0.5 * max(0, len(group) - 6)) * (0.72 + 0.28 * density)
                if distinct < 3:
                    series *= 0.70
                fan = 0.0
                if distinct >= 3:
                    fan = min(34.0, (6 + 6.5 * min(3, distinct - 3) + max(0, distinct - 6)) * (0.77 + 0.23 * density))
                night_count = sum(is_night(hours[i]) for i in group)
                if night_count >= 3 and distinct >= 4 and span <= 40:
                    series += (5 + 3 * min(3, night_count - 3)) * (0.75 + 0.25 * math.exp(-span / 30))
                channel_values = [channels[i] for i in group if pd.notna(channels[i])]
                homogeneous = 0.0
                if channel_values and distinct >= 3:
                    channel, count = Counter(channel_values).most_common(1)[0]
                    share = count / len(group)
                    if share >= 0.8:
                        homogeneous = (4 + 3 * clip((len(group) - 3) / 5)) * clip((share - 0.7) / 0.3)
                        if channel == 'web' and len(group) >= 8:
                            homogeneous += 3
                for i in group:
                    record('f03_rapid_series', i, series, (len(group), span))
                    record('f10_fan_out', i, fan, (distinct, span))
                    if homogeneous:
                        record('f11_homogeneous_channel', i, homogeneous, (channel, count, len(group)))

        # 6. Incoming diversity; ordinary monthly hubs are dampened.
        for account, indices in incoming.items():
            groups = maximal_groups([g for g in window_groups(indices, times, cfg['incoming_window_hours'] * 60, 3)], times)
            for group in groups:
                distinct = len({senders[i] for i in group})
                if distinct < 3:
                    continue
                span = (times[group[-1]] - times[group[0]]).total_seconds() / 3600
                total = sum(amounts[i] for i in group)
                median = float(np.median([amounts[i] for i in group]))
                by_amount = defaultdict(list)
                for i in group:
                    by_amount[amounts[i]].append(i)
                equal_count = max((len({senders[i] for i in g}) for g in by_amount.values()), default=0)
                fixed = account in fixed_accounts
                strong = fixed or equal_count >= 4 or (distinct >= 8 and total >= 150000) or (span <= 6 and total >= 150000) or (distinct >= 5 and (total >= 200000 or median >= 30000))
                if len(group) >= cfg['incoming_min_distinct'] or (len(group) >= 3 and span <= 2 and total >= 100000):
                    diversity = (8 + 2 * min(9, distinct - 3) + 3 * math.exp(-span / 28)) * (1 if strong else 0.28)
                    if distinct >= 5 and not strong:
                        diversity = min(5.0, diversity)
                    if len(group) == 3 and span <= 2 and total >= 100000:
                        diversity = min(diversity, 11.0)
                    for i in group:
                        record('f06_incoming_diversity', i, min(26.0, diversity), (distinct, span*60))
                if strong and len(group) >= 5 and not fixed:
                    values = [channels[i] for i in group if pd.notna(channels[i])]
                    if values:
                        _, count = Counter(values).most_common(1)[0]
                        share = count / len(group)
                        if share >= 0.8:
                            for i in group:
                                record('f11_homogeneous_channel', i, 6 * clip((share - 0.7) / 0.3), (Counter(values).most_common(1)[0][0], count, len(group)))

        # 7 and 18. Threshold proximity/structuring and repeated directed pairs.
        def threshold_info(amount):
            for threshold in cfg['round_thresholds']:
                if threshold * (1 - cfg['threshold_tolerance']) <= amount < threshold:
                    return threshold, (threshold - amount) / threshold
            return None, None

        for i, amount in enumerate(amounts):
            threshold, distance = threshold_info(amount)
            if threshold is not None:
                strength = clip((cfg['threshold_tolerance'] - distance) / max(0.001, cfg['threshold_tolerance'] - 0.005))
                f['f07_threshold_structuring'][i] = 1 + 5 * strength
                facts[i]['f07'] = (threshold, 1)

        for (sender, receiver), indices in pairs.items():
            if len(indices) >= 2:
                values = [amounts[i] for i in indices]
                median = float(np.median(values))
                cv = float(np.std(values) / max(median, 1))
                span_days = (times[indices[-1]] - times[indices[0]]).total_seconds() / 86400
                if len(indices) >= cfg['pair_repeat_min_count']:
                    if span_days <= 7 and cv <= 0.35:
                        repetition = min(8.0, 4 + 1.5 * (len(indices) - 3))
                    elif span_days <= 14 and cv <= 0.35:
                        repetition = min(6.0, 3 + 0.7 * (len(indices) - 3))
                    else:
                        repetition = min(4.0, 1.5 + 0.5 * (len(indices) - 3))
                    for i in indices:
                        record('f18_repeated_pair', i, repetition, (len(indices),))
                elif span_days <= 1 and cv <= 0.2:
                    for i in indices:
                        record('f18_repeated_pair', i, 2.0, (len(indices),))

            by_threshold = defaultdict(list)
            for i in indices:
                threshold, _ = threshold_info(amounts[i])
                if threshold is not None:
                    by_threshold[threshold].append(i)
            for threshold, candidates in by_threshold.items():
                for group in maximal_groups([g for g in window_groups(candidates, times, cfg['threshold_repeat_window_hours'] * 60, cfg['threshold_repeat_min_count'])], times):
                    values = [amounts[i] for i in group]
                    if max(values) - min(values) > threshold * 0.035:
                        continue
                    span = (times[group[-1]] - times[group[0]]).total_seconds() / 3600
                    closeness = float(np.mean([(threshold - value) / threshold for value in values]))
                    strength = 41 + 3 * min(3, len(group) - 3) + 3 * math.exp(-span / 8) + 3 * clip((0.035 - closeness) / 0.035)
                    for i in group:
                        record('f07_threshold_structuring', i, strength, (threshold, len(group)))
                    channel_values = [channels[i] for i in group if pd.notna(channels[i])]
                    if channel_values:
                        _, count = Counter(channel_values).most_common(1)[0]
                        share = count / len(group)
                        if share >= 0.8:
                            for i in group:
                                record('f11_homogeneous_channel', i, 6 * clip((share - 0.7) / 0.3), (Counter(channel_values).most_common(1)[0][0], count, len(group)))

        # 19. Same-account outgoing city switch.
        for account, indices in outgoing.items():
            for pos, j in enumerate(indices):
                for i in reversed(indices[:pos]):
                    gap = (times[j] - times[i]).total_seconds() / 60
                    if gap > cfg['city_switch_window_minutes']:
                        break
                    if pd.notna(cities[i]) and pd.notna(cities[j]) and cities[i] != cities[j]:
                        strength = 10 + 8 * (1 - gap / cfg['city_switch_window_minutes'])
                        record('f19_city_switch', i, strength, (cities[i], cities[j], gap))
                        record('f19_city_switch', j, strength, (cities[i], cities[j], gap))

        # 23. Incoming concentration on one sender (weak on its own).
        for account, indices in incoming.items():
            if len(indices) < 4:
                continue
            by_sender = defaultdict(list)
            for i in indices:
                by_sender[senders[i]].append(i)
            sender, group = max(by_sender.items(), key=lambda item: len(item[1]))
            share = len(group) / len(indices)
            if len(group) >= 3 and share >= 0.60:
                strength = 2 + 3 * (share - 0.60) / 0.40
                for i in group:
                    record('f23_sender_concentration', i, strength, (len(group), len(indices)))

        # 22. Short sender history with a large outgoing operation.
        for i in range(n):
            count = len(outgoing[senders[i]])
            if amounts[i] >= cfg['amount_large'] and count <= cfg['short_history_max_count']:
                base = 11 if count == 1 else 10 if count == 2 else 7
                f['f22_short_sender_history'][i] = base * (0.75 + 0.25 * clip((amounts[i] - cfg['amount_large']) / 400000))
                facts[i]['f22'] = (count,)

        # 4, 5, 20. Direct temporal pass-through; age and geography are contextual.
        direct_links = []
        for account, out_indices in outgoing.items():
            for j in out_indices:
                if amounts[j] < cfg['transit_min_amount']:
                    continue
                for i in incoming.get(account, []):
                    if i == j or senders[i] == account or receivers[j] == account:
                        continue
                    gap = (times[j] - times[i]).total_seconds() / 60
                    if gap < 0 or gap > cfg['transit_window_minutes'] or amounts[i] < cfg['transit_min_amount']:
                        continue
                    ratio = amounts[j] / amounts[i]
                    if not cfg['transit_ratio_min'] <= ratio <= cfg['transit_ratio_max']:
                        continue
                    quality = 1 - min(1.0, abs(1 - ratio) / 0.25)
                    if quality < 0.08:
                        continue
                    strength = (20 + 19 * math.exp(-gap / 80) + 10 * quality) * (0.90 + 0.10 * clip((min(amounts[i], amounts[j]) - 20000) / 100000))
                    if gap <= 3 and ratio >= 0.9:
                        strength += 8
                    direct_links.append((i, j, gap, ratio, strength))
                    record('f05_transit', i, strength, (account, amounts[i], amounts[j], gap))
                    record('f05_transit', j, strength, (account, amounts[i], amounts[j], gap))
                    if pd.notna(cities[i]) and pd.notna(cities[j]) and cities[i] != cities[j]:
                        geo = 4 + 3 * math.exp(-gap / 120)
                        record('f20_network_geography', i, geo, (cities[i], cities[j]))
                        record('f20_network_geography', j, geo, (cities[i], cities[j]))
                    age = age_at(account, times[j])
                    if age is not None and 0 <= age <= cfg['new_account_max_age'] and min(amounts[i], amounts[j]) >= 50000:
                        young = (8 + 6 * math.exp(-gap / 130) + 4 * clip((min(amounts[i], amounts[j]) - 50000) / 250000)) * (0.75 + 0.25 * (cfg['new_account_max_age'] - age) / cfg['new_account_max_age'])
                        record('f04_new_account_transit', i, young, (account, age))
                        record('f04_new_account_transit', j, young, (account, age))

        # 5. Aggregate incoming funds followed by a near-full outgoing transfer.
        for account, out_indices in outgoing.items():
            for j in out_indices:
                if amounts[j] < cfg['amount_large']:
                    continue
                for window in [36 * 60, 48 * 60]:
                    group = [i for i in incoming.get(account, []) if 0 <= (times[j] - times[i]).total_seconds() / 60 <= window]
                    if len(group) < 3 or len({senders[i] for i in group}) < 3:
                        continue
                    total = sum(amounts[i] for i in group)
                    ratio = amounts[j] / total if total else 0
                    if not 0.75 <= ratio <= 1.08:
                        continue
                    quality = 1 - min(1.0, abs(1 - ratio) / 0.25)
                    span = (times[group[-1]] - times[group[0]]).total_seconds() / 3600
                    outgoing_strength = (14 + 8 * quality) * (0.9 + 0.1 * math.exp(-span / 36))
                    record('f05_transit', j, outgoing_strength, (account, total, amounts[j], (times[j]-times[group[-1]]).total_seconds()/60))
                    for i in group:
                        incoming_strength = (8 + 3 * quality) * (0.82 + 0.18 * clip(amounts[i] / max(1, total / len(group))))
                        record('f05_transit', i, incoming_strength, (account, total, amounts[j], (times[j]-times[group[-1]]).total_seconds()/60))
                    age = age_at(account, times[j])
                    if age is not None and 0 <= age <= cfg['new_account_max_age']:
                        young = 12 + 3 * math.exp(-span / 36) + 2 * quality
                        record('f04_new_account_transit', j, young, (account, age))
                        for i in group:
                            record('f04_new_account_transit', i, 2 + 3 * quality, (account, age))

        # 12, 13, 14, 20. Temporal multi-hop chains and cycles.
        adjacency = defaultdict(list)
        cycle_adjacency = defaultdict(list)
        for i, j, gap, ratio, _ in direct_links:
            if gap <= cfg['chain_window_minutes'] and 0.78 <= ratio <= 1.04 and min(amounts[i], amounts[j]) >= cfg['chain_min_amount']:
                adjacency[i].append(j)
            if gap <= cfg['cycle_window_minutes'] and 0.78 <= ratio <= 1.08 and min(amounts[i], amounts[j]) >= cfg['cycle_min_amount']:
                cycle_adjacency[i].append(j)
        for graph in [adjacency, cycle_adjacency]:
            for i in graph:
                graph[i] = sorted(set(graph[i]))

        def enumerate_paths(start):
            stack = [([start], [senders[start], receivers[start]])]
            while stack:
                path, visited = stack.pop()
                last = path[-1]
                extended = False
                for j in adjacency.get(last, []):
                    if receivers[j] in visited or len(path) >= cfg['chain_max_edges']:
                        continue
                    if (times[j] - times[start]).total_seconds() > 10 * 3600:
                        continue
                    stack.append((path + [j], visited + [receivers[j]]))
                    extended = True
                if not extended or len(path) >= cfg['chain_min_edges']:
                    yield path

        for start in range(n):
            for path in enumerate_paths(start):
                if len(path) < cfg['chain_min_edges']:
                    continue
                chain = 13 if len(path) == 3 else min(38.0, 28 + 5 * (len(path) - 4))
                distinct_cities = len({cities[i] for i in path if pd.notna(cities[i])})
                geo = 3 + 3 * (distinct_cities - 1) if distinct_cities >= 2 else 0
                decreasing = all(amounts[b] < amounts[a] and 0.72 <= amounts[b] / amounts[a] <= 0.9995 for a, b in zip(path, path[1:]))
                reduction = 1 - amounts[path[-1]] / amounts[path[0]]
                decrease = 7 + 5 * min(2, len(path) - 2) + 5 * clip((reduction - 0.025) / 0.18) if decreasing and reduction >= 0.05 else 0
                for i in path:
                    record('f12_chain', i, chain, (len(path), (times[path[-1]]-times[path[0]]).total_seconds()/60))
                    record('f13_gradual_decrease', i, decrease, (amounts[path[0]], amounts[path[-1]]))
                    record('f20_network_geography', i, geo, tuple(sorted({cities[k] for k in path if pd.notna(cities[k])})))

        cycles = set()
        for start in range(n):
            origin = senders[start]
            stack = [([start], [origin, receivers[start]])]
            while stack:
                path, visited = stack.pop()
                last = path[-1]
                if len(path) >= 3 and receivers[last] == origin:
                    cycles.add(tuple(sorted(path)))
                    continue
                if len(path) >= cfg['cycle_max_edges']:
                    continue
                for j in cycle_adjacency.get(last, []):
                    if j in path or (times[j] - times[start]).total_seconds() > cfg['cycle_total_hours'] * 3600:
                        continue
                    if receivers[j] == origin:
                        if len(path) >= 2:
                            stack.append((path + [j], visited + [receivers[j]]))
                    elif receivers[j] not in visited:
                        stack.append((path + [j], visited + [receivers[j]]))
        for cycle in cycles:
            path = sorted(cycle)
            span = (max(times[i] for i in path) - min(times[i] for i in path)).total_seconds() / 3600
            retention = min(amounts[i] for i in path) / max(amounts[i] for i in path)
            strength = 34 + 4 * math.exp(-span / 8) + 4 * clip((retention - 0.75) / 0.25) + 3 * (len(path) - 3)
            distinct_cities = len({cities[i] for i in path if pd.notna(cities[i])})
            for i in path:
                record('f14_cycle', i, strength, (len(path), span*60))
                if distinct_cities >= 2:
                    record('f20_network_geography', i, 3 + 3 * (distinct_cities - 1), tuple(sorted({cities[k] for k in path if pd.notna(cities[k])})))

        # 15. Split of one large input into multiple recipients.
        split_events = []
        for account, in_indices in incoming.items():
            outs = outgoing.get(account, [])
            for i in in_indices:
                if amounts[i] < cfg['split_min_amount']:
                    continue
                group = [j for j in outs if 0 <= (times[j] - times[i]).total_seconds() / 60 <= cfg['split_window_minutes'] and amounts[j] >= 0.10 * amounts[i]]
                unique = {}
                for j in group:
                    unique.setdefault(receivers[j], j)
                group = list(unique.values())
                if len(group) < cfg['split_min_recipients'] or len(group) > 8:
                    continue
                ratio = sum(amounts[j] for j in group) / amounts[i]
                if not 0.70 <= ratio <= 1.10:
                    continue
                span = (times[group[-1]] - times[group[0]]).total_seconds() / 60
                quality = 1 - min(1.0, abs(1 - ratio) / 0.30)
                strength = 27 + 6 * min(3, len(group) - 2) + 4 * quality + 3 * math.exp(-span / 45)
                record('f15_split', i, strength, (amounts[i], len(group), sum(amounts[k] for k in group)))
                for j in group:
                    record('f15_split', j, strength, (amounts[i], len(group), sum(amounts[k] for k in group)))
                age = age_at(account, times[i])
                if age is not None and 0 <= age <= cfg['new_account_max_age']:
                    young = 11 + 3 * math.exp(-cfg['split_window_minutes'] / 120) + 3 * quality
                    record('f04_new_account_transit', i, young, (account, age))
                    for j in group:
                        record('f04_new_account_transit', j, young, (account, age))
                split_events.append((i, tuple(group), account))

        # 16. Multiple distinct high-value branches converge.
        merge_events = []
        for account, indices in incoming.items():
            for group in maximal_groups([g for g in window_groups(indices, times, cfg['merge_window_minutes'], cfg['merge_min_senders'])], times):
                large = [i for i in group if amounts[i] >= cfg['merge_min_each']]
                distinct = len({senders[i] for i in large})
                total = sum(amounts[i] for i in large)
                if distinct < cfg['merge_min_senders'] or total < cfg['merge_min_total']:
                    continue
                span = (times[large[-1]] - times[large[0]]).total_seconds() / 60
                strength = 27 + 5 * min(3, distinct - 3) + 5 * math.exp(-span / 45) + 3 * clip((total - 150000) / 650000)
                for i in large:
                    record('f16_merge', i, strength, (distinct, total, span))
                merge_events.append((account, tuple(large)))

        # Split -> near-full branch relays -> merge: contextual bonus within features 15/16.
        for source, split_group, split_account in split_events:
            for merge_account, merge_group in merge_events:
                if merge_account == split_account:
                    continue
                matched = [(i, j) for i in split_group for j in merge_group if receivers[i] == senders[j] and 0 <= (times[j] - times[i]).total_seconds() / 60 <= 120 and 0.75 <= amounts[j] / amounts[i] <= 1.08]
                if len(matched) < 2:
                    continue
                linked = [source] + [i for i, _ in matched] + [j for _, j in matched]
                bonus = 4 + min(2, len(matched) - 2)
                for i in linked:
                    if f['f15_split'][i] > 0:
                        set_max(f['f15_split'], i, f['f15_split'][i] + bonus)
                    if f['f16_merge'][i] > 0:
                        set_max(f['f16_merge'], i, f['f16_merge'][i] + bonus)
                distinct_cities = len({cities[i] for i in linked if pd.notna(cities[i])})
                if distinct_cities >= 2:
                    for i in linked:
                        record('f20_network_geography', i, 3 + 3 * (distinct_cities - 1), tuple(sorted({cities[k] for k in linked if pd.notna(cities[k])})))

        # 17. Material incoming flow to a receiver with low observed outflow.
        for account, indices in incoming.items():
            if len(indices) < cfg['accumulation_min_count']:
                continue
            total_in = sum(amounts[i] for i in indices)
            total_out = sum(amounts[i] for i in outgoing.get(account, []))
            if total_in < cfg['accumulation_min_total'] or total_out / total_in > cfg['accumulation_max_out_ratio']:
                continue
            for i in indices:
                share = amounts[i] / total_in
                if share < 0.08 or amounts[i] < 50000:
                    continue
                strength = (7 + 5 * math.log2(total_in / cfg['accumulation_min_total'])) * (0.55 + 0.45 * clip(share / 0.60))
                strength += 2 * (1 - min(1, total_out / total_in / cfg['accumulation_max_out_ratio']))
                record('f17_accumulation', i, min(18.0, strength), (total_in, total_out))

        # 21. Large ATM at the end of a chain; ATM alone is not proof.
        for i in range(n):
            if pd.notna(channels[i]) and channels[i] == 'atm' and amounts[i] >= cfg['amount_large']:
                if (f['f12_chain'][i] or f['f14_cycle'][i]) and not adjacency.get(i):
                    f['f21_atm_terminal'][i] = 13 + 3 * clip((amounts[i] - cfg['amount_large']) / 500000)
                    facts[i]['f21'] = (True,)
                elif f['f05_transit'][i]:
                    f['f21_atm_terminal'][i] = 6
                    facts[i]['f21'] = (False,)

        # 24. Exact timestamp coincidence is never a standalone risk.
        by_time = defaultdict(list)
        for i in range(n):
            by_time[times[i]].append(i)
        for group in by_time.values():
            if len(group) < 2:
                continue
            for i in group:
                for j in group:
                    if i == j:
                        continue
                    shared = {senders[i], receivers[i]} & {senders[j], receivers[j]}
                    strong = any(f[name][k] for name in ['f12_chain', 'f14_cycle', 'f15_split', 'f16_merge'] for k in [i, j])
                    if shared and strong:
                        record('f24_timestamp_coincidence', i, 1.0, (frame.transaction_id.iloc[j], times[i].strftime("%H:%M:%S")))

        for name in FEATURE_NAMES:
            f[name] = np.clip(f[name], 0, FEATURE_CAPS[name])
        features = pd.DataFrame(f, index=frame.index)
        details = {'facts': facts, 'sender_ratio': ratios, 'direct_links': direct_links, 'cycles': cycles, 'split_events': split_events, 'merge_events': merge_events}
        return features, baseline, details
