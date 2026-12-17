#!/usr/bin/env python3
"""Extract genuine same-half snap transitions from official nflverse PBP.
Feed the JSON array to recorded_epa_test.cjs. Actual next snap clock is used
to assess the EP model; this does not validate simulator clock or kick rules.
"""
import csv
import gzip
import json
import sys

with gzip.open(sys.argv[1], "rt", newline="") as f:
    reader = csv.DictReader(f)
    rows = [r for r in reader if all(r[k] not in ("", "NA") for k in
            ("down", "yardline_100", "ydstogo", "ep", "half_seconds_remaining", "posteam", "qtr"))]
out = []
for a, b in zip(rows, rows[1:]):
    if a["game_id"] != b["game_id"] or a["game_half"] != b["game_half"] or a["qtr"] not in "1234":
        continue
    if a["play_type"] not in ("pass", "run") or a["penalty"] == "1" or a["touchdown"] == "1" or a["safety"] == "1" or a["fumble"] == "1":
        continue
    if b["play_type"] not in ("pass", "run", "punt", "field_goal", "qb_kneel", "qb_spike") or a["epa"] in ("", "NA"):
        continue
    def state(r):
        return [int(float(r["down"])), float(r["ydstogo"]), 100-float(r["yardline_100"]), float(r["half_seconds_remaining"])]
    x, y = state(a), state(b)
    sign = 1 if a["posteam"] == b["posteam"] else -1
    # Verify the source's published EPA agrees with this pair; reject skipped
    # possession changes, post-play adjustments and ambiguous clock transitions.
    ea = float(a["epa"])
    if abs(sign*float(b["ep"])-float(a["ep"])-ea) > 0.00002:
        continue
    out.append([a["game_id"], a["play_id"], x, y, sign, ea])
json.dump(out, sys.stdout, separators=(",", ":"))
