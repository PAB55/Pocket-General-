"""Build the complete 2026 NFLverse package locally, without GitHub Actions.
Python 3.10+, standard library only. Run from a clean clone on Windows/macOS/Linux.
Default: validate in a temporary directory and write the reviewed snapshots to the clone.
--publish additionally commits and pushes exactly the validated files.
--source-dir accepts the four official .csv.gz (or .csv) downloads for offline processing.
"""
import argparse
import csv
import gzip
import hashlib
import io
import json
import os
import re
import shutil
import subprocess
import tempfile
import urllib.request
from pathlib import Path
from datetime import datetime, timezone

import calibrate_nflverse as cal
import refresh_2026_franchise_data as src
import bundle_preloaded_2026 as bundle

ROOT = Path(__file__).resolve().parents[1]
ASSETS = {
    "pbp/play_by_play_2026.csv.gz": "play_by_play_2026.csv.gz",
    "nextgen_stats/ngs_passing.csv.gz": "ngs_passing.csv.gz",
    "nextgen_stats/ngs_receiving.csv.gz": "ngs_receiving.csv.gz",
    "rosters/roster_2026.csv.gz": "roster_2026.csv.gz",
}
FILES = ["data/calibration/2026.json", "data/calibration/manifest.json",
         "data/scenarios/2026.json", "data/profiles/2026.json", "data/rosters/2026.json",
         "data/manifest-2026.json"]
TEAMS = set("BUF MIA NE NYJ BAL CIN CLE PIT HOU IND JAX TEN DEN KC LV LAC DAL NYG PHI WAS CHI DET GB MIN ATL CAR NO TB ARI LAR SF SEA".split())

def require(condition, message):
    if not condition:
        raise ValueError(message)

def sha(path):
    with path.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest() if hasattr(hashlib, "file_digest") else hashlib.sha256(f.read()).hexdigest()

def git(*args):
    return subprocess.check_output(["git", *args], cwd=ROOT, text=True).strip()

def acquire(key, target, source_dir):
    filename = ASSETS[key]
    url = src.ROOT + "/" + key
    if source_dir:
        choices = [source_dir / filename, source_dir / filename.removesuffix(".gz")]
        supplied = next((p for p in choices if p.is_file()), None)
        require(supplied is not None, "Missing input: " + filename)
        shutil.copyfile(supplied, target)
        origin = "user-supplied NFLverse-format file (origin not independently verified)"
    else:
        req = urllib.request.Request(url, headers={"User-Agent":"Pocket-General-local-publisher/1.0"})
        with urllib.request.urlopen(req, timeout=180) as response, target.open("wb") as f:
            shutil.copyfileobj(response, f)
        origin = "official NFLverse release URL"
    require(target.stat().st_size > 1000, "Incomplete download: " + filename)
    with target.open("rb") as f:
        compressed = f.read(2) == b"\x1f\x8b"
    return {"url":url,"origin":origin,"sha256":sha(target),"bytes":target.stat().st_size,
            "gzip":compressed}

def read_rows(path, compressed):
    data = gzip.open(path, "rt", encoding="utf-8-sig", newline="") if compressed else path.open("r",encoding="utf-8-sig",newline="")
    # DictReader is used by the existing calibrator's schema validator.
    return csv.DictReader(data)

def validate(stage):
    def load(name):
        return json.loads((stage / name).read_text(encoding="utf-8"))
    p,m,s,q,r = [load(name) for name in FILES[:5]]
    l=p["league"]
    require(p["schema"]==1 and p["season"]==2026 and p["meta"]["plays"]>=1000,"Invalid calibration")
    require(set(p["teams"])==TEAMS,"Calibration must cover all 32 teams")
    require(l["attempts"]>=500 and .4<=l["completion"]<=.85 and .005<=l["interception"]<=.09 and .02<=l["sack"]<=.18 and .15<=l["run_rate"]<=.75,"Implausible league rates")
    require("2026" not in m.get("errors",{}) and m["published"]["2026"]["generated_at"]==p["generated_at"],"Manifest mismatch")
    require(s["season"]==q["season"]==r["season"]==2026,"Season mismatch")
    plays=s["plays"]
    require(len(plays)>=1000 and len({a["id"] for a in plays})==len(plays),"Insufficient or duplicate scenarios")
    require(all(a["season"]==2026 and 1<=a["down"]<=4 and 1<=a["need"]<=100-a["spot"]<=99 for a in plays),"Invalid scenario")
    week=p["meta"]["last_week"]
    require(1<=week<=18 and max(a["week"] for a in plays)==week,"Scenario/calibration week mismatch")
    profiles=q["profile"]
    require(len(profiles["qbs"])>=24 and profiles["last_week"]>=max(1,week-1),"Incomplete or stale NGS")
    require(len(profiles["receivers"])>=24,"Incomplete NGS receiving profiles")
    require(set(r["teams"])==TEAMS and all(len(a)>=15 for a in r["teams"].values()),"Incomplete active rosters")
    require(all(x["status"] in ("ACT","ACTIVE") for a in r["teams"].values() for x in a),"Inactive roster identity")
    return {"week":week,"plays":p["meta"]["plays"],"scenarios":len(plays),
            "qbs":len(profiles["qbs"]),"rosters":sum(map(len,r["teams"].values()))}

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source-dir",type=Path)
    parser.add_argument("--publish",action="store_true")
    args=parser.parse_args()
    inputs=args.source_dir.resolve() if args.source_dir else None
    require(git("remote","get-url","origin") in ("https://github.com/PAB55/Pocket-General-","https://github.com/PAB55/Pocket-General-.git","git@github.com:PAB55/Pocket-General-.git"),"Wrong repository")
    require(git("branch","--show-current")=="main" and not git("status","--porcelain"),"Use a clean main checkout; no local changes will be overwritten")
    if args.publish:
        require(inputs is None,"Offline inputs cannot be automatically published as verified official downloads. Review source provenance and commit manually.")
        subprocess.check_call(["git","pull","--ff-only","origin","main"],cwd=ROOT)
        require(not (ROOT / "data/scenarios/2026-manifest.json").exists()
                and not (ROOT / "data/preloaded-2026.js").exists(),
                "Automatic publication would overwrite the live 2026 archive or preloaded data. "
                "Build without --publish and review the snapshots separately.")
    cal.self_test()
    with tempfile.TemporaryDirectory(prefix="pocket-general-2026-") as tmp:
        stage=Path(tmp)
        paths={}
        sources={}
        for key in ASSETS:
            target=stage/ASSETS[key]
            sources[key]=acquire(key,target,inputs)
            paths[key]=target
        readers=[]
        def read(key):
            rows=read_rows(paths[key],sources[key]["gzip"])
            readers.append(rows)
            return rows
        # Both builders consume the SAME downloaded PBP bytes, eliminating duplicated downloads.
        cal.download=read
        src.rows=lambda url: read(url.removeprefix(src.ROOT+"/"))
        cal.OUT=stage/"data/calibration"
        cal.OUT.mkdir(parents=True)
        for old in (ROOT/"data/calibration").glob("20*.json"):
            shutil.copyfile(old,cal.OUT/old.name)
        try:
            cal.main([2026])
            sample=src.scenarios()
            profile=src.profiles()
            roster=src.rosters()
            stamp=datetime.now(timezone.utc).isoformat()
            src.write(stage/FILES[2],{"season":2026,"generated_at":stamp,"source":"NFLverse PBP; CC BY 4.0","plays":sample})
            src.write(stage/FILES[3],{"season":2026,"generated_at":stamp,"source":"NFLverse NGS; modeled physical defaults","profile":profile})
            src.write(stage/FILES[4],roster)
            summary=validate(stage)
            src.write(stage/FILES[5],{"schema":1,"season":2026,"generated_at":stamp,
                      "summary":summary,"sources":sources,
                      "files":{name:{"sha256":sha(stage/name),"bytes":(stage/name).stat().st_size} for name in FILES[:5]}})
            if inputs:
                # Do not label a locally supplied file as independently verified.
                for name in FILES[:5]:
                    if name==FILES[1]:
                        continue
                    p=stage/name
                    obj=json.loads(p.read_text(encoding="utf-8"))
                    obj["localImport"]=True
                    src.write(p,obj)
                manifest=json.loads((stage/FILES[5]).read_text(encoding="utf-8"))
                manifest["files"]={name:{"sha256":sha(stage/name),"bytes":(stage/name).stat().st_size} for name in FILES[:5]}
                src.write(stage/FILES[5],manifest)
            bundle.build(stage, context_root=ROOT)
            # Stage all outputs before touching repository files.
            for name in FILES + [bundle.BUNDLE]:
                destination=ROOT/name
                destination.parent.mkdir(parents=True,exist_ok=True)
                shutil.copyfile(stage/name,destination)
            print(json.dumps(summary,indent=2))
        finally:
            # csv.DictReader retains its reader, and these streams are closed on process exit.
            readers.clear()
    if args.publish:
        subprocess.check_call(["git","add","--",*FILES,bundle.BUNDLE],cwd=ROOT)
        subprocess.check_call(["git","commit","-m","Publish validated 2026 NFLverse source package"],cwd=ROOT)
        subprocess.check_call(["git","push","origin","main"],cwd=ROOT)
    else:
        print("All source files and the startup bundle prepared; review and publish together. No push performed.")
if __name__=="__main__":
    main()
