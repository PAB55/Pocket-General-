"""Publish compact, real 2026 NFLverse game situations and NGS profiles.
Sources: NFLverse releases, CC BY 4.0 (https://github.com/nflverse).
No inferred coverage, route charting or tracking data is included.
"""
import csv, gzip, io, json, math, random, urllib.request
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path

ROOT = "https://github.com/nflverse/nflverse-data/releases/download"
YEAR = 2026
def download(url):
    req = urllib.request.Request(url, headers={"User-Agent": "Pocket-General-data-refresh/1.0"})
    with urllib.request.urlopen(req, timeout=120) as resp:
        raw = resp.read()
    return gzip.decompress(raw) if raw[:2] == b"\x1f\x8b" else raw
def rows(url):
    return csv.DictReader(io.StringIO(download(url).decode("utf-8-sig")))
def num(x):
    try:
        a = float(x)
        return a if math.isfinite(a) else None
    except (TypeError, ValueError):
        return None
def integer(x):
    v = num(x)
    return int(v) if v is not None and v.is_integer() else None
def write(path, obj):
    dest = Path(path)
    dest.parent.mkdir(parents=True, exist_ok=True)
    tmp = dest.with_suffix(".tmp")
    tmp.write_text(json.dumps(obj, separators=(",", ":"), ensure_ascii=True), encoding="utf-8")
    tmp.replace(dest)
def scenarios():
    grouped = defaultdict(list)
    for a in rows(f"{ROOT}/pbp/play_by_play_{YEAR}.csv.gz"):
        if integer(a.get("season")) != YEAR or a.get("season_type") != "REG":
            continue
        if a.get("play_type") != "pass" and integer(a.get("qb_dropback")) != 1:
            continue
        down, need, distance, week, quarter, seconds = [integer(a.get(k)) for k in ("down","ydstogo","yardline_100","week","qtr","quarter_seconds_remaining")]
        if None in (down,need,distance,week,quarter,seconds) or not (1 <= down <= 4 and 1 <= need <= distance <= 99 and 1 <= week <= 18):
            continue
        off, de, game, play = [a.get(k) for k in ("posteam","defteam","game_id","play_id")]
        if not all((off,de,game,play)):
            continue
        off_score, def_score = integer(a.get("posteam_score")), integer(a.get("defteam_score"))
        row = {"id": f"NFLVERSE:{game}:{play}", "season": YEAR, "week": week, "offense": off, "defense": de,
               "down": down, "need": need, "spot": 100-distance, "quarter": quarter, "seconds": seconds,
               "offScore": off_score, "defScore": def_score, "scoreDiff": (off_score-def_score) if None not in (off_score,def_score) else 0,
               "apiSource": "NFLVERSE", "shotgun": integer(a.get("shotgun")), "noHuddle": integer(a.get("no_huddle")),
               "original": {"text": a.get("desc","")[:500], "gain": num(a.get("yards_gained")), "date": a.get("game_date"),
                            "actualEPA": num(a.get("epa")), "actualWPA": num(a.get("wpa")),
                            "offAfter": integer(a.get("posteam_score_post")), "defAfter": integer(a.get("defteam_score_post"))}}
        grouped[(game,off)].append(row)
    if not grouped:
        raise RuntimeError("No qualifying 2026 NFLverse dropbacks; leave existing snapshot intact.")
    sample = []
    for key, data in sorted(grouped.items()):
        # Stable, stratified sample: each down and field-position band has a chance.
        bands = defaultdict(list)
        for row in data:
            bands[(row["down"], row["spot"]//20)].append(row)
        r = random.Random(":".join(key))
        for band in sorted(bands):
            candidates = bands[band]
            sample.extend(r.sample(candidates, min(2, len(candidates))))
    sample.sort(key=lambda x: (x["week"],x["id"]))
    return sample
def profiles():
    out = {"qbs": {}, "qbTeams": {}, "receivers": {}, "last_week": 0}
    fields = {"passing":["avg_time_to_throw","aggressiveness","avg_intended_air_yards","completion_percentage_above_expectation","passer_rating"],
              "receiving":["avg_separation","catch_percentage","avg_air_distance","avg_yac_above_expectation"]}
    for kind, keys in fields.items():
        groups = defaultdict(list)
        try:
            data = rows(f"{ROOT}/nextgen_stats/ngs_{kind}.csv.gz")
            for a in data:
                if integer(a.get("season")) != YEAR or a.get("season_type") != "REG":
                    continue
                week = integer(a.get("week"))
                weight = num(a.get("attempts" if kind=="passing" else "targets"))
                vals = [num(a.get(k)) for k in keys]
                if week is None or not weight or any(v is None for v in vals) or not a.get("player_gsis_id"):
                    continue
                groups[a["player_gsis_id"]].append((week, weight, vals, a))
        except Exception:
            if kind=="passing":
                raise
            continue
        for pid, samples in groups.items():
            weekly = [x for x in samples if x[0] > 0]
            summary = next((x for x in samples if x[0] == 0),None)
            if weekly:
                out["last_week"] = max(out["last_week"], max(x[0] for x in weekly))
            if summary:
                _, weight, vals, a = summary
            elif weekly:
                weight = sum(x[1] for x in weekly)
                vals = [sum(x[1]*x[2][i] for x in weekly)/weight for i in range(len(keys))]
                a = max(weekly,key=lambda x:x[0])[3]
            else:
                continue
            if weight < (50 if kind=="passing" else 15):
                continue
            name, team, pos = a.get("player_display_name"), a.get("team_abbr"), a.get("player_position")
            if not name or not team:
                continue
            if kind=="passing":
                out["qbs"][name] = [round(v,4) for v in vals]+[1,7.2]
                out["qbTeams"][name] = team
            elif pos in ("WR","TE","RB"):
                out["receivers"].setdefault(team,[]).append({"id":pid,"pos":pos,"targets":weight,"values":[name]+[round(v,4) for v in vals]+[8.7 if pos=="TE" else 9.5]})
    for team in out["receivers"]:
        out["receivers"][team].sort(key=lambda x:-x["targets"])
    if not out["qbs"]:
        raise RuntimeError("No qualifying 2026 NGS QB profiles")
    return out
if __name__ == "__main__":
    stamp = datetime.now(timezone.utc).isoformat()
    sample = scenarios()
    write("data/scenarios/2026.json", {"season":YEAR,"generated_at":stamp,"source":"NFLverse PBP; CC BY 4.0","plays":sample})
    print(f"Published {len(sample)} real dropbacks, through week {max(x['week'] for x in sample)}.")
    try:
        profile = profiles()
        write("data/profiles/2026.json", {"season":YEAR,"generated_at":stamp,"source":"NFLverse NGS; modeled physical defaults","profile":profile})
        print(f"Published {len(profile['qbs'])} QB profiles through week {profile['last_week']}.")
    except Exception as exc:
        print(f"NGS snapshot not refreshed: {exc}")
