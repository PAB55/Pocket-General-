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
if ! python3 scripts/refresh_2026_franchise_data.py; then
  echo "Optional scenario/NGS refresh failed; validated calibration can still be published." >&2
fi
# Confirm the exact snapshot is present, not just a successful shell command.
python3 - <<'PY'
import json
from pathlib import Path
p=json.loads(Path("data/calibration/2026.json").read_text())
m=json.loads(Path("data/calibration/manifest.json").read_text())
assert p["season"]==2026 and p["schema"]==1 and p["meta"]["plays"]>=1000
assert len(p["teams"])>=24 and "2026" not in m.get("errors",{})
assert m["published"]["2026"]["generated_at"]==p["generated_at"]
print("Validated",p["meta"]["plays"],"plays; through week",p["meta"]["last_week"],"at",p["generated_at"])
PY
if [[ "${1:-}" != "--publish" ]]; then
  echo "Validated files saved locally. Review them before committing; no push performed."
  exit 0
fi
git add data/calibration/2026.json data/calibration/manifest.json
if [[ -f data/scenarios/2026.json ]]; then git add data/scenarios/2026.json; fi
if [[ -f data/profiles/2026.json ]]; then git add data/profiles/2026.json; fi
if git diff --cached --quiet; then echo "No snapshot changes."; exit 0; fi
git commit -m "Publish validated NFLverse 2026 data from local refresh"
git push origin main
