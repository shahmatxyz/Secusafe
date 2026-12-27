"""Generate the reference CSV with the same scoring profile as the web API."""
import csv
from pathlib import Path

from .config import REQUIRED_COLUMNS
from .risk import analyze


def export_results(source: Path, destination: Path) -> None:
    if source.resolve() == destination.resolve():
        raise ValueError("Source and destination must differ")
    with source.open(encoding="utf-8-sig", newline="") as stream:
        rows = [[r[key] for key in REQUIRED_COLUMNS] for r in csv.DictReader(stream)]
    scores = analyze(rows)
    with destination.open("w", encoding="utf-8", newline="") as stream:
        writer = csv.writer(stream, lineterminator="\n")
        writer.writerow(["transaction_id", "risk_score"])
        writer.writerows((key, value["score"]) for key, value in scores.items())


if __name__ == "__main__":
    root = Path(__file__).resolve().parents[2]
    export_results(root / "data/transactions.csv", root / "results.csv")
