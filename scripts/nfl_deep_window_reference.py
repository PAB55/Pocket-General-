#!/usr/bin/env python3
"""Build an NFL deep-throw reference from local FTN and nflverse snapshots."""
import argparse
import csv
import gzip
import hashlib
import json
from collections import Counter, defaultdict
from pathlib import Path


def build(source, years):
    files, cells, scope = {}, defaultdict(Counter), {}
    for year in years:
        ftn, pbp = source / f"ftn_charting_{year}.csv", source / f"play_by_play_{year}.csv.gz"
        for file in (ftn, pbp):
            with file.open("rb") as f:
                files[file.name] = hashlib.file_digest(f, "sha256").hexdigest()
        with ftn.open(newline="") as f:
            chart = {}
            for row in csv.DictReader(f):
                key = row["nflverse_game_id"], row["nflverse_play_id"]
                if key in chart:
                    raise ValueError(f"Duplicate FTN play: {key}")
                chart[key] = row
        seen, weeks, games = set(), set(), set()
        with gzip.open(pbp, "rt", newline="") as f:
            for row in csv.DictReader(f):
                key = row["game_id"], row["play_id"]
                if (row["season_type"] != "REG" or row["play_type"] != "pass"
                    or row["pass_attempt"] != "1" or row["qb_spike"] != "0"
                    or row["two_point_attempt"] != "0" or not row["air_yards"]
                    or (year == 2026 and int(row["week"]) > 14)):
                    continue
                depth = float(row["air_yards"])
                if depth < 20:
                    continue
                charted = chart.get(key)
                if not charted or any(charted[x] != "FALSE" for x in
                                      ("is_throw_away", "is_screen_pass", "is_rpo", "is_trick_play")):
                    continue
                if key in seen:
                    raise ValueError(f"Duplicate play-by-play play: {key}")
                seen.add(key)
                weeks.add(int(row["week"]))
                games.add(key[0])
                band = "30+" if depth >= 30 else "20–29"
                comp, pick = row["complete_pass"] == "1", row["interception"] == "1"
                assert not (comp and pick)
                contexts = ["all"]
                hit = row["qb_hit"]
                if charted["is_qb_out_of_pocket"] == "FALSE" and hit in ("0", "1"):
                    contexts.append("pocket_hit" if hit == "1" else "pocket_no_recorded_hit")
                    if hit == "0" and charted["is_contested_ball"] in ("TRUE", "FALSE"):
                        kind = "contested" if charted["is_contested_ball"] == "TRUE" else "not_charted_contested"
                        contexts.append("pocket_no_recorded_hit_" + kind)
                for context in contexts:
                    g = cells[str(year), band, context]
                    g["attempts"] += 1
                    g["completions"] += comp
                    g["interceptions"] += pick
                    g["incompletions_excluding_interceptions"] += not comp and not pick
        scope[str(year)] = {"games": len(games), "max_week": max(weeks), "attempts": len(seen)}
    return {
        "design": "Join by game/play IDs. Regular season with known air yards, excluding throwaways, spikes, screens, RPOs, trick plays and two-point attempts. 2026, if included, ends at week 14.",
        "limits": "No recorded QB hit is not absence of pressure. FTN contest is an observed chart tag, not a test of pre-release QB decisions or simulator separation thresholds.",
        "files": files, "scope": scope,
        "cohorts": [{"season": int(y), "depth": d, "context": c, **dict(g)} for (y, d, c), g in sorted(cells.items())]
    }


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("source_dir", type=Path)
    p.add_argument("--years", nargs="+", type=int, default=[2024, 2025, 2026])
    args = p.parse_args()
    print(json.dumps(build(args.source_dir, args.years), ensure_ascii=False, indent=2))
