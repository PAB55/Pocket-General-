"""Export real NFL pre-snap situations for Pocket General.
Usage: python -m pip install nflreadpy
       python sync_scenarios.py
       python sync_scenarios.py --seasons 2018 2019 2020 --per-season 3000
Import the resulting historical_scenarios.json in Game Settings.
Data attribution: nflverse/nflfastR play-by-play (CC BY 4.0 where applicable).
Optional participation coverage is included only if explicitly requested.
No original play outcomes or guessed historical routes are exported.
"""
import argparse
import json
import math
import random
from pathlib import Path

def integer(value):
    try:
        x = float(value)
        return int(x) if math.isfinite(x) and x == int(x) else None
    except (TypeError, ValueError, OverflowError):
        return None

def normalize_coverage(value):
    if not isinstance(value, str):
        return None
    return {"COVER_0": "Cover 0 blitz", "COVER_1": "Cover 1",
            "COVER_2": "Cover 2", "COVER_3": "Cover 3",
            "COVER_4": "Cover 4", "COVER_0_MAN": "Cover 0 blitz",
            "COVER_1_MAN": "Cover 1", "COVER_2_ZONE": "Cover 2",
            "COVER_3_ZONE": "Cover 3", "COVER_4_ZONE": "Cover 4"}.get(
                value.strip().upper().replace(" ", "_").replace("-", "_"))

def build(rows, coverage=None):
    coverage = coverage or {}
    out, seen = [], set()
    for r in rows:
        if r.get("season_type") not in ("REG", "POST") or (r.get("play_type") != "pass" and integer(r.get("qb_dropback")) != 1):
            continue
        year, down, need, distance = map(integer, (r.get("season"), r.get("down"),
                    r.get("ydstogo"), r.get("yardline_100")))
        play_id = integer(r.get("play_id"))
        game = r.get("game_id")
        if not game or play_id is None or year is None or down not in (1,2,3,4):
            continue
        if distance is None or need is None or not 1 <= distance <= 99 or not 1 <= need <= distance:
            continue
        key = (str(game), play_id)
        if key in seen:
            continue
        seen.add(key)
        chart = coverage.get(key) or {}
        out.append({"id": f"{game}:{play_id}", "season": year,
            "week": integer(r.get("week")) or 0, "offense": str(r.get("posteam") or ""),
            "defense": str(r.get("defteam") or ""), "down": down, "spot": 100-distance,
            "need": need, "quarter": integer(r.get("qtr")) or 0,
            "seconds": integer(r.get("quarter_seconds_remaining")) or 0,
            "scoreDiff": integer(r.get("score_differential")) or 0,
            "coverage": chart.get("coverage"), "coverageRaw": chart.get("coverageRaw"),
            "formation": chart.get("formation"), "personnel": chart.get("personnel"),
            "rush": chart.get("rush"), "defenseBox": chart.get("defenseBox"),
            "shotgun": integer(r.get("shotgun")), "noHuddle": integer(r.get("no_huddle"))})
    return out

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--seasons", type=int, nargs="+", default=list(range(2018, 2027)))
    parser.add_argument("--per-season", type=int, default=0, help="Stratified sample cap; 0 = all plays")
    parser.add_argument("--coverage", action="store_true", help="Attempt optional participation-charted coverage")
    parser.add_argument("--output", default="historical_scenarios.json")
    parser.add_argument("--split", action="store_true", help="Write season-specific files and manifest for the web game")
    parser.add_argument("--require-all", action="store_true", help="Fail without writing output if any requested season is unavailable")
    args = parser.parse_args()
    if any(y < 2018 or y > 2026 for y in args.seasons) or args.per_season < 0:
        parser.error("Use 2018–2026 and nonnegative cap")
    import nflreadpy as nfl
    all_plays, available, missing = [], [], []
    for y in args.seasons:
        try:
            df = nfl.load_pbp(y)
            cols = ["game_id","play_id","season","season_type","play_type","week","posteam","defteam",
                    "down","ydstogo","yardline_100","qtr","quarter_seconds_remaining","score_differential",
                    "qb_dropback","shotgun","no_huddle"]
            rows = df.select([c for c in cols if c in df.columns]).to_dicts()
        except Exception as e:
            print(f"{y}: unavailable ({e})")
            missing.append(y)
            continue
        cov = {}
        if args.coverage:
            try:
                part = nfl.load_participation(y)
                cols = ["nflverse_game_id","play_id","defense_coverage_type","offense_formation","offense_personnel","number_of_pass_rushers","defenders_in_box"]
                for a in part.select([c for c in cols if c in part.columns]).iter_rows(named=True):
                    raw = a.get("defense_coverage_type")
                    cov[(str(a["nflverse_game_id"]),integer(a["play_id"]))] = {
                        "coverage": normalize_coverage(raw), "coverageRaw": raw,
                        "formation": a.get("offense_formation"), "personnel": a.get("offense_personnel"),
                        "rush": integer(a.get("number_of_pass_rushers")), "defenseBox": integer(a.get("defenders_in_box"))}
            except Exception as e:
                print(f"{y}: participation coverage unavailable ({e}); leaving coverage uncharted")
        plays = build(rows, cov)
        if not plays:
            missing.append(y)
            continue
        # Deterministic down-stratified selection, ensuring rare fourth downs survive.
        if args.per_season and len(plays) > args.per_season:
            rng = random.Random(y)
            selected = []
            for d in range(1,5):
                group = [p for p in plays if p["down"] == d]
                quota = args.per_season // 4 + (1 if d <= args.per_season % 4 else 0)
                selected.extend(rng.sample(group, min(quota,len(group))))
            if len(selected) < args.per_season:
                ids = {p["id"] for p in selected}
                remaining = [p for p in plays if p["id"] not in ids]
                selected.extend(rng.sample(remaining,min(args.per_season-len(selected),len(remaining))))
            plays = selected
        available.append(y)
        all_plays.extend(plays)
        print(f"{y}: {len(plays)} situations, {sum(bool(p['coverage']) for p in plays)} charted coverages")
    if not all_plays or (args.require_all and missing):
        raise SystemExit(f"Required data unavailable: {missing}; existing output untouched")
    payload = {"schema":1,"source":"nflverse/nflfastR play-by-play; optional participation charting",
               "attribution":"https://nflreadr.nflverse.com/reference/load_pbp.html",
               "available_seasons":available,"unavailable_seasons":missing,"plays":all_plays}
    if args.split:
        directory = Path(args.output)
        directory.mkdir(parents=True, exist_ok=True)
        manifest = {k:v for k,v in payload.items() if k != "plays"}
        manifest["attribution"] = "Play-by-play: nflverse/nflfastR (CC BY 4.0); participation: NFL Next Gen Stats via nflverse through 2022, FTN Data via nflverse 2023 onward (CC BY-SA 4.0). See DATA_SOURCES.md."
        manifest["seasons"] = {}
        for y in available:
            rows = [p for p in all_plays if p["season"] == y]
            filename = f"{y}.json"
            path = directory / filename
            path.write_text(json.dumps({"schema":1,"plays":rows},separators=(",",":"),ensure_ascii=True,allow_nan=False),encoding="utf-8")
            manifest["seasons"][str(y)] = {"file":filename,"plays":len(rows),"charted_coverage":sum(bool(p["coverage"]) for p in rows),"latest_week":max(p["week"] for p in rows)}
        (directory / "manifest.json").write_text(json.dumps(manifest,indent=2,allow_nan=False),encoding="utf-8")
        print(f"Saved {len(all_plays)} situations across {len(available)} seasons")
        return
    out = Path(args.output)
    tmp = out.with_suffix(".tmp")
    tmp.write_text(json.dumps(payload,separators=(",",":"),ensure_ascii=True,allow_nan=False),encoding="utf-8")
    tmp.replace(out)
    print(f"Saved {len(all_plays)} real pre-snap game states to {out}. Original routes and outcomes are not reconstructed.")
if __name__ == "__main__":
    main()
