#!/usr/bin/env python3
"""CLI and compatibility entry point for the standalone algorithm."""
import argparse
import pandas as pd
import sys
from pathlib import Path

if not __package__:
    sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
    __package__ = 'analysis'

from . import (DEFAULT_CONFIG, FEATURE_CAPS, FEATURE_NAMES, REQUIRED_COLUMNS,
               VERSION, RiskEngine, load_config, load_transactions, validate_transactions)


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description='Score all transactions with 24 explainable risk features.')
    parser.add_argument('input_path', nargs='?', help='Input CSV path, or - for stdin.')
    parser.add_argument('--input', dest='input_flag', help='Input CSV path (alternative to positional input).')
    parser.add_argument('-o', '--output', default='risk_scores.csv', help='Output CSV path, or - for stdout (default: risk_scores.csv).')
    parser.add_argument('--method', choices=['rules', 'isolation-forest', 'hybrid'], default='rules', help='Scoring method (default: rules).')
    parser.add_argument('--config', help='Optional JSON config overriding defaults.')
    levels = parser.add_mutually_exclusive_group()
    levels.add_argument('--include-level', '--levels', dest='include_level', action='store_true', help='Include risk_level (default).')
    levels.add_argument('--no-level', '--no-levels', dest='include_level', action='store_false', help='Return only transaction_id and risk_score unless --explain is set.')
    parser.set_defaults(include_level=True)
    parser.add_argument('--explain', action='store_true', help='Add risk level, raw score, baseline and 24 feature contributions.')
    parser.add_argument('--encoding', default='utf-8-sig', help='Input encoding (default: utf-8-sig).')
    parser.add_argument('--delimiter', help='CSV delimiter; auto-detected by default.')
    parser.add_argument('--timezone', help='Timezone for timestamp parsing, e.g. Asia/Almaty.')
    parser.add_argument('--seed', type=int, help='Override ML random seed.')
    parser.add_argument('--trees', type=int, help='Override Isolation Forest tree count.')
    parser.add_argument('--max-samples', type=int, help='Override Isolation Forest sample size.')
    parser.add_argument('--version', action='version', version=VERSION)
    return parser


def main(argv=None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)
    input_path = args.input_flag or args.input_path
    if not input_path:
        parser.error('Provide an input CSV path, for example: python risk_algorithm.py transactions.csv -o risk_scores.csv')
    try:
        config = load_config(args.config)
        if args.seed is not None:
            config['ml']['random_state'] = args.seed
        if args.trees is not None:
            config['ml']['n_estimators'] = args.trees
        if args.max_samples is not None:
            config['ml']['max_samples'] = args.max_samples
        if args.output != '-' and input_path != '-' and Path(args.output).resolve() == Path(input_path).resolve():
            raise ValueError('Input and output paths must be different; refusing to overwrite the source CSV.')
        frame = load_transactions(input_path, encoding=args.encoding, delimiter=args.delimiter, timezone=args.timezone)
        engine = RiskEngine(config)
        result = engine.score(frame, method=args.method, explain=args.explain, include_level=args.include_level)
        if args.output == '-':
            result.to_csv(sys.stdout, index=False, lineterminator='\n')
        else:
            output = Path(args.output)
            output.parent.mkdir(parents=True, exist_ok=True)
            result.to_csv(output, index=False, lineterminator='\n')
            print(f'Wrote {len(result)} rows to {output} (method={args.method}).', file=sys.stderr)
        return 0
    except (ValueError, OSError, RuntimeError, pd.errors.ParserError) as exc:
        print(f'Error: {exc}', file=sys.stderr)
        return 2


if __name__ == '__main__':
    raise SystemExit(main())
