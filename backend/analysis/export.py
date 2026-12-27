"""Run from backend with python -m analysis.export."""
import csv
from pathlib import Path
from . import REQUIRED_COLUMNS
from .risk import analyze

root = Path(__file__).resolve().parents[2]
with (root/'data/transactions.csv').open(encoding='utf-8-sig', newline='') as source:
    rows = [[r[key] for key in REQUIRED_COLUMNS] for r in csv.DictReader(source)]
scores = analyze(rows)
with (root/'results.csv').open('w', encoding='utf-8', newline='') as output:
    writer = csv.writer(output, lineterminator='\n')
    writer.writerow(['transaction_id', 'risk_score'])
    writer.writerows((key, value['score']) for key, value in scores.items())
