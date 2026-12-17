#!/usr/bin/env python3
"""Extract regulation scoring and kicking plays from official 2025 nflverse PBP."""
import csv
import gzip
import json
import sys

with gzip.open(sys.argv[1], "rt", newline="") as src:
    rows = list(csv.DictReader(src))

def state(r):
    try:
        d, n, y, h = [float(r[k]) for k in ("down", "ydstogo", "yardline_100", "half_seconds_remaining")]
        return [int(d), n, 100-y, h] if 1 <= d <= 4 and 1 <= n <= y < 100 and 0 <= h <= 1800 else None
    except ValueError:
        return None

out = []
for i, a in enumerate(rows):
    before = state(a)
    if not before or a["qtr"] not in {"1", "2", "3", "4"} or a["penalty"] == "1" or a["epa"] in {"", "NA"}:
        continue
    success = a["field_goal_result"] == "made"
    if a["touchdown"] == "1" and a["play_type"] in {"run", "pass"}:
        if a["td_team"] == a["posteam"]:
            kind, points = "touchdown", 7
        elif a["interception"] == "1":
            kind, points = "pick-six", -7
        else:
            continue
    elif a["safety"] == "1" and a["play_type"] in {"run", "pass"}:
        kind, points = "safety", -2
    elif a["play_type"] == "field_goal" and a["field_goal_result"] in {"made", "missed"}:
        kind, points = ("field-goal" if success else "missed-field-goal"), (3 if success else 0)
    elif a["play_type"] == "punt" and a["touchdown"] != "1" and a["safety"] != "1" and a["fumble"] != "1":
        kind, points = "punt", 0
    else:
        continue
    next_snap = kickoff = None
    for b in rows[i+1:i+20]:
        if b["game_id"] != a["game_id"] or b["game_half"] != a["game_half"]:
            break
        if b["kickoff_attempt"] == "1" and kickoff is None:
            kickoff = b
        if state(b) and b["play_type"] in {"pass", "run", "punt", "field_goal", "qb_kneel", "qb_spike"}:
            next_snap = b
            break
    if not next_snap:
        # Omit cases without a verified following down; terminal accounting tested separately.
        continue
    sign = 1 if next_snap["posteam"] == a["posteam"] else -1
    if sign != (1 if kind == "pick-six" else -1):
        continue
    after = state(next_snap)
    # For scoring plays use time at the ensuing kickoff when present, otherwise
    # the next offense's recorded clock. Keep actual return spots for punts/misses.
    clock = after[3]
    if kickoff and kickoff["half_seconds_remaining"] not in ("", "NA"):
        clock = float(kickoff["half_seconds_remaining"])
    if not 0 <= clock <= before[3]:
        continue
    out.append([kind, before, after, clock, points, sign, float(a["epa"])])
json.dump(out, sys.stdout, separators=(",", ":"))
