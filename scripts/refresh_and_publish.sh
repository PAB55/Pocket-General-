#!/usr/bin/env bash
# Run from a clean Pocket-General checkout. No database server or GitHub runner.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
case "$(git remote get-url origin)" in
  https://github.com/PAB55/Pocket-General-|https://github.com/PAB55/Pocket-General-.git|git@github.com:PAB55/Pocket-General-.git) ;;
  *) echo "Wrong repository; refusing to publish." >&2; exit 1 ;;
esac
if [[ "$(git branch --show-current)" != main || -n "$(git status --porcelain)" ]]; then
  echo "Use a clean main checkout; existing changes are not touched." >&2
  exit 1
fi
git pull --ff-only origin main
python3 scripts/calibrate_nflverse.py --self-test
python3 scripts/calibrate_nflverse.py --years 2026
python3 scripts/refresh_2026_franchise_data.py
# Confirm the exact snapshot is present, not just a successful shell command.
python3 - <<'PY'
import json
from pathlib import Path
p=json.loads(Path("data/calibration/2026.json").read_text())
m=json.loads(Path("data/calibration/manifest.json").read_text())
assert p["season"]==2026 and p["schema"]==1 and p["meta"]["plays"]>=1000
assert len(p["teams"])>=24 and "2026" not in m.get("errors",{})
assert m["published"]["2026"]["generated_at"]==p["generated_at"]
s=json.loads(Path("data/scenarios/2026.json").read_text())
q=json.loads(Path("data/profiles/2026.json").read_text())
r=json.loads(Path("data/rosters/2026.json").read_text())
assert s["season"]==q["season"]==r["season"]==2026
assert len(s["plays"])>=1000 and all(x["season"]==2026 for x in s["plays"])
assert len(q["profile"]["qbs"])>=24 and q["profile"]["last_week"]>0
assert len(r["teams"])==32 and min(map(len,r["teams"].values()))>=15
assert max(x["week"] for x in s["plays"])==p["meta"]["last_week"], "Scenario/calibration week mismatch"
assert q["profile"]["last_week"]>=p["meta"]["last_week"]-1, "NGS lags more than one week"
print("Validated",p["meta"]["plays"],"plays; through week",p["meta"]["last_week"],"at",p["generated_at"])
print("Validated all four 2026 snapshot types:",len(s["plays"]),"scenarios,",len(q["profile"]["qbs"]),"QB profiles,",sum(map(len,r["teams"].values())),"active roster identities")
PY
if [[ "${1:-}" != "--publish" ]]; then
  echo "Validated files saved locally. Review them before committing; no push performed."
  exit 0
fi
git add data/calibration/2026.json data/calibration/manifest.json data/scenarios/2026.json data/profiles/2026.json data/rosters/2026.json
if git diff --cached --quiet; then echo "No snapshot changes."; exit 0; fi
git commit -m "Publish validated NFLverse 2026 data from local refresh"
git push origin main
