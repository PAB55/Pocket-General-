#!/usr/bin/env python3
"""Project local official nflverse CSV(.gz) files into trainer JSONL; no network."""
import argparse
import csv
import gzip
import hashlib
import json
from pathlib import Path

FIELDS = ("game_id", "play_id", "season", "season_type", "play_type", "qtr",
          "posteam", "home_team", "roof", "down", "ydstogo", "yardline_100",
          "half_seconds_remaining", "posteam_timeouts_remaining",
          "defteam_timeouts_remaining", "ep")

def sha256(path):
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()

def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--output", required=True, type=Path)
    p.add_argument("inputs", nargs="+", type=Path)
    args = p.parse_args()
    if len(set(x.resolve() for x in args.inputs)) != len(args.inputs):
        p.error("duplicate inputs")
    if args.output.suffix != ".jsonl":
        p.error("output must end in .jsonl")
    manifest = args.output.with_suffix(".manifest.json")
    if args.output.exists() or manifest.exists():
        p.error("output or manifest already exists")
    entries = []
    try:
        with args.output.open("x", encoding="utf-8") as out:
            for path in args.inputs:
                opener = gzip.open if path.suffix == ".gz" else open
                count = 0
                with opener(path, "rt", encoding="utf-8-sig", newline="") as src:
                    reader = csv.DictReader(src)
                    missing = set(FIELDS) - set(reader.fieldnames or ())
                    if missing:
                        raise ValueError(f"{path}: missing {sorted(missing)}")
                    for row in reader:
                        if None in row or any(row[k] is None for k in FIELDS):
                            raise ValueError(f"{path}: malformed row {reader.line_num}")
                        out.write(json.dumps({k: row[k] for k in FIELDS}, separators=(",", ":")) + "\n")
                        count += 1
                entries.append({"name": path.name, "sha256": sha256(path), "rows": count})
        with manifest.open("x", encoding="utf-8") as m:
            json.dump({"source": "user-supplied local CSV; verify nflverse provenance independently",
                       "inputs": entries, "output_sha256": sha256(args.output)}, m, indent=2)
    except Exception:
        # Preserve originals; do not leave a partially generated training input.
        args.output.unlink(missing_ok=True)
        raise

if __name__ == "__main__":
    main()
