"""Regenerate the static startup bundle from the reviewed, published data packs."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BUNDLE = "data/preloaded-2026.js"

def build(root=ROOT, context_root=None):
    root = Path(root)
    def read(name):
        return json.loads((root / name).read_text(encoding="utf-8"))
    profile = read("data/profiles/2026.json")
    roster = read("data/rosters/2026.json")
    scenarios = read("data/scenarios/2026.json")
    calibration = read("data/calibration/2026.json")
    if any(p["season"] != 2026 for p in (profile, roster, scenarios, calibration)):
        raise ValueError("Season mismatch")
    context = Path(context_root or root) / "data/team-context/2026.json"
    data = {"profile": profile["profile"], "roster": roster, "calibration": calibration}
    if context.exists():
        data["teamContext"] = json.loads(context.read_text(encoding="utf-8"))
    data["scenario"] = {k: scenarios[k] for k in ("sourceType", "coverage", "plays") if k in scenarios}
    output = root / BUNDLE
    output.parent.mkdir(parents=True, exist_ok=True)
    tmp = output.with_suffix(".tmp")
    tmp.write_text("/* Generated static data snapshot; source provenance in JSON packs. */\nwindow.PG_PRELOADED_2026=" + json.dumps(data, ensure_ascii=False, separators=(",", ":"), allow_nan=False) + ";\n", encoding="utf-8")
    tmp.replace(output)
    return output

if __name__ == "__main__":
    print(build())
