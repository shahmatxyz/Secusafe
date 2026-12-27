"""Read CSV files and validate API and CLI transaction frames."""
import io
import sys
from pathlib import Path

import numpy as np
import pandas as pd

from .config import REQUIRED_COLUMNS


def load_transactions(path: str, encoding: str = 'utf-8-sig', delimiter: str | None = None, timezone: str | None = None) -> pd.DataFrame:
    if path == '-':
        data = sys.stdin.read()
        stream = io.StringIO(data)
    else:
        if not Path(path).is_file():
            raise FileNotFoundError(f'Input file not found: {path}')
        stream = path
    kwargs = {'keep_default_na': False, 'dtype': {name: 'string' for name in ['transaction_id', 'timestamp', 'sender_account', 'receiver_account', 'channel', 'city']}}
    if path != '-':
        kwargs['encoding'] = encoding
    if delimiter:
        frame = pd.read_csv(stream, sep=delimiter, **kwargs)
    else:
        try:
            frame = pd.read_csv(stream, sep=None, engine='python', **kwargs)
        except pd.errors.ParserError:
            if path == '-':
                stream = io.StringIO(data)
            frame = pd.read_csv(stream, sep=',', **kwargs)
    return validate_transactions(frame, timezone=timezone)


def validate_transactions(frame: pd.DataFrame, timezone: str | None = None) -> pd.DataFrame:
    if not isinstance(frame, pd.DataFrame):
        raise ValueError('Input must be a pandas DataFrame or CSV file.')
    missing = [column for column in REQUIRED_COLUMNS if column not in frame.columns]
    if missing:
        raise ValueError('Missing required columns: ' + ', '.join(missing))
    if frame.empty:
        raise ValueError('Input contains no transactions.')
    frame = frame.copy().reset_index(drop=True)
    for column in ['transaction_id', 'sender_account', 'receiver_account']:
        frame[column] = frame[column].astype('string').str.strip()
        if frame[column].isna().any() or frame[column].eq('').any():
            raise ValueError(f'{column} must not be empty.')
    if frame.transaction_id.duplicated().any():
        duplicates = frame.loc[frame.transaction_id.duplicated(False), 'transaction_id'].unique().tolist()
        raise ValueError('Duplicate transaction_id values: ' + ', '.join(map(str, duplicates[:10])))

    frame['amount'] = pd.to_numeric(frame['amount'], errors='coerce')
    if frame.amount.isna().any() or not np.isfinite(frame.amount.to_numpy(dtype=float, na_value=np.nan)).all() or frame.amount.le(0).any():
        raise ValueError('amount must be a finite number greater than zero for every transaction.')

    raw_timestamps = frame.timestamp.astype('string').str.strip()
    aware = raw_timestamps.str.contains(r'(?:T|\s)\d{1,2}:\d{2}.*(?:Z|UTC|GMT|[+-]\d{2}(?::?\d{2})?)\s*$', case=False, regex=True, na=False)
    if aware.any() and not aware.all():
        # Invalid timestamps are reported first; valid naive and aware values may not be mixed.
        probe = pd.to_datetime(raw_timestamps, errors='coerce', format='mixed', utc=True)
        if probe.isna().any():
            bad = frame.loc[probe.isna(), 'transaction_id'].head(10).tolist()
            raise ValueError('Unparseable timestamp for: ' + ', '.join(map(str, bad)))
        raise ValueError('Do not mix timestamps with and without a timezone/offset; use one format or provide offsets for all rows.')
    parsed = pd.to_datetime(raw_timestamps, errors='coerce', format='mixed', utc=bool(aware.any()))
    if parsed.isna().any():
        bad = frame.loc[parsed.isna(), 'transaction_id'].head(10).tolist()
        raise ValueError('Unparseable timestamp for: ' + ', '.join(map(str, bad)))
    try:
        if isinstance(parsed.dtype, pd.DatetimeTZDtype):
            parsed = parsed.dt.tz_convert(timezone or 'UTC')
        elif timezone:
            parsed = parsed.dt.tz_localize(timezone)
    except Exception as exc:
        raise ValueError(f'Invalid timezone or ambiguous/nonexistent local time ({timezone}): {exc}') from exc
    frame['timestamp'] = parsed

    frame['channel'] = frame.channel.astype('string').str.strip().str.lower().replace('', pd.NA)
    frame['city'] = frame.city.astype('string').str.strip().replace('', pd.NA)
    age_text = frame.sender_account_age_days.astype('string').str.strip()
    age = pd.to_numeric(age_text, errors='coerce')
    if (age_text.notna() & age_text.ne('') & age.isna()).any():
        bad = frame.loc[age_text.notna() & age_text.ne('') & age.isna(), 'transaction_id'].head(10).tolist()
        raise ValueError('sender_account_age_days must be numeric or empty for: ' + ', '.join(map(str, bad)))
    if age.notna().any() and (age.dropna().lt(0).any() or not np.isfinite(age.dropna().to_numpy(dtype=float)).all()):
        raise ValueError('sender_account_age_days must be finite and not negative.')
    frame['sender_account_age_days'] = age
    return frame
