"""SQLite build -> compact validated browser calibration. No server required.
PBP & NGS: nflverse; participation: FTN Data via nflverse (2023+) or NFL NGS via nflverse (through 2022), CC BY-SA 4.0.
Calibration is descriptive, not causal or tracking data. Run: python3 scripts/calibrate_nflverse.py.
"""
import csv, gzip, io, json, math, os, sqlite3, time, urllib.request, statistics
from collections import defaultdict, Counter
from datetime import datetime, timezone
from pathlib import Path
ROOT="https://github.com/nflverse/nflverse-data/releases/download"
YEARS=list(range(2026,2017,-1))
OUT=Path("data/calibration")
COV={"COVER_0":"Cover 0 blitz","COVER_1":"Cover 1","COVER_2":"Cover 2","COVER_3":"Cover 3","COVER_4":"Cover 4","COVER_6":"Cover 6","COVER_9":"Cover 9","2_MAN":"Cover 2 Man"}
def num(v):
    try:
        x=float(v)
        return x if math.isfinite(x) else None
    except (ValueError,TypeError): return None
def n(row,k,default=0):
    v=num(row.get(k))
    return default if v is None else v
def download(path):
    url=ROOT+"/"+path
    for attempt in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(url,headers={"User-Agent":"Pocket-General/1.0"}),timeout=120) as r:
                raw=r.read()
            if raw[:2]==b"\x1f\x8b":raw=gzip.decompress(raw)
            return csv.DictReader(io.StringIO(raw.decode("utf-8-sig")))
        except Exception as e:
            print(f"{path}: attempt {attempt+1}: {e}",flush=True)
            if attempt==2:raise
            time.sleep(2**attempt)
def bucket(need): return "short" if need<=4 else "long" if need>=9 else "medium"
def stats(rows):
    p=[r for r in rows if r[0]=="pass"]; a=[r for r in p if not r[3] and r[6] is not None]; runs=[r for r in rows if r[0]=="run"]
    ratio=lambda k,d:round(k/max(1,d),5)
    mean=lambda a:round(statistics.mean(a),3) if a else None
    return {"n":len(rows),"dropbacks":len(p),"attempts":len(a),"runs":len(runs),
        "run_rate":ratio(len(runs),len(rows)),"completion":ratio(sum(r[1] for r in a),len(a)),
        "interception":ratio(sum(r[2] for r in a),len(a)),"sack":ratio(sum(r[3] for r in p),len(p)),
        "complete_gain":mean([r[4] for r in a if r[1]]),"rush_gain":mean([r[4] for r in runs]),
        "cpoe":mean([r[5] for r in a if r[5] is not None])}
def ingest(db,year):
    data=download(f"pbp/play_by_play_{year}.csv.gz")
    required={'game_id','play_id','season','season_type','down','ydstogo','yardline_100','posteam','defteam','play_type','qb_dropback','pass_attempt','complete_pass','interception','sack','yards_gained','week'}
    if getattr(data,'fieldnames',None) is not None and not required.issubset(data.fieldnames):
        raise ValueError(f'Missing NFLverse columns: {sorted(required-set(data.fieldnames))}')
    count=0;last=0;seen=set()
    for a in data:
        if a.get("season_type")!="REG" or n(a,"season")!=year:continue
        down,need,yto=[n(a,k) for k in ("down","ydstogo","yardline_100")]
        if not(1<=down<=4 and 1<=need<=yto<=99) or a.get('play_type') in ('no_play','qb_kneel','qb_spike') or n(a,'play_deleted') or n(a,"no_play") or n(a,"qb_kneel") or n(a,"qb_spike"):continue
        kind="pass" if n(a,"qb_dropback")==1 and not n(a,"qb_scramble") else "run" if a.get("play_type")=="run" or n(a,"qb_scramble") else ""
        if not kind:continue
        game,play,off,de=a.get("game_id"),n(a,"play_id"),a.get("posteam"),a.get("defteam")
        off,de=("LAR" if team=="LA" else team for team in (off,de))
        if not all((game,play,off,de)) or (game,play) in seen:continue
        seen.add((game,play));week=int(n(a,"week"));last=max(last,week)
        # pass_attempt can include sacks in some data definitions; explicitly exclude sacks.
        attempt=1 if kind=="pass" and not n(a,"sack") and (n(a,"pass_attempt") or n(a,"complete_pass") or n(a,"incomplete_pass") or n(a,"interception")) else None
        db.execute("INSERT INTO plays VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",(year,week,game,play,off,de,int(down),int(need),int(100-yto),kind,int(n(a,"complete_pass")),int(n(a,"interception")),int(n(a,"sack")),n(a,"yards_gained"),num(a.get("cpoe")),attempt,int(n(a,"qtr")),int(n(a,"quarter_seconds_remaining")),a.get("drive"),a.get("passer_player_id"),a.get("receiver_player_id"),a.get("game_date")))
        count+=1
    if count<1000:raise ValueError(f"{year}: only {count} eligible plays")
    db.commit();return {"plays":count,"last_week":last}
def chart(db,year):
    try: data=download(f"pbp_participation/pbp_participation_{year}.csv")
    except Exception:return 0
    records=[]
    for a in data:
        name=COV.get(str(a.get("defense_coverage_type","")).upper());rush=num(a.get("number_of_pass_rushers"))
        if not name:continue
        records.append((a.get("nflverse_game_id"),num(a.get("play_id")),name,int(rush) if rush is not None and 2<=rush<=7 else None))
    db.executemany("INSERT OR IGNORE INTO chart VALUES (?,?,?,?)",records);db.commit()
    return len(records)
def build(db,year,meta):
    q="SELECT kind,complete,pick,sack,gain,cpoe,attempt FROM plays WHERE year=?"
    league=stats(db.execute(q,(year,)).fetchall())
    if league["attempts"]<500 or not .4<=league["completion"]<=.85 or not .005<=league["interception"]<=.09 or not .02<=league["sack"]<=.18:raise ValueError(f"Invalid league rates {year}: {league}")
    teams={}
    for (team,) in db.execute("SELECT DISTINCT off FROM plays WHERE year=?",(year,)):
        o=stats(db.execute(q+" AND off=?",(year,team)).fetchall());d=stats(db.execute(q+" AND def=?",(year,team)).fetchall())
        teams[team]={"offense":o,"defense":d}
    cov={}
    for team,down,need,spot,name,rush in db.execute("SELECT def,down,need,spot,coverage,rush FROM plays JOIN chart USING(game,play) WHERE year=? AND kind='pass'",(year,)):
        for key in (team, f"{team}:{down}:{bucket(need)}:{int(spot>=80)}"):
            g=cov.setdefault(key,{"n":0,"counts":{},"rush_n":0,"blitz":0})
            g["n"]+=1;g["counts"][name]=g["counts"].get(name,0)+1
            if rush is not None:g["rush_n"]+=1;g["blitz"]+=int(rush>=5)
    # Snap-to-next-snap elapsed time only for consecutive inbounds completions/runs, same possession and quarter.
    # This includes live-play duration. Subtract modeled 5s to obtain an approximate between-play runoff.
    gaps=[]
    for row in db.execute("""SELECT a.seconds-b.seconds FROM plays a JOIN plays b ON a.game=b.game AND a.play<b.play
        WHERE a.year=? AND a.drive=b.drive AND a.off=b.off AND a.qtr=b.qtr AND a.qtr<=4
        AND a.seconds-b.seconds BETWEEN 15 AND 45 AND (a.kind='run' OR a.complete=1)
        AND b.play=(SELECT min(c.play) FROM plays c WHERE c.game=a.game AND c.play>a.play)""",(year,)):
        gaps.append(row[0])
    # Player ratings are derived estimates from performance, not scouting grades.
    players={}
    for pid,team,attempts,comps,picks,cpoe in db.execute("""SELECT passer,off,count(*),sum(complete),sum(pick),avg(cpoe) FROM plays WHERE year=? AND attempt=1 AND passer IS NOT NULL AND passer!='' GROUP BY passer,off HAVING count(*)>=50""",(year,)):
        players[pid+":"+team]={"position":"QB","team":team,"n":attempts,"completion":round(comps/attempts,4),"interception":round(picks/attempts,4),"cpoe":round(cpoe,3) if cpoe is not None else None}
    return {"schema":1,"season":year,"meta":meta,"league":league,"teams":teams,"coverage":cov,"players":players,"pacing":{"n":len(gaps),"runoff_median":round(statistics.median(gaps)-5,2) if gaps else None,"method":"same drive/quarter consecutive scrimmage snap gaps 15–45s minus modeled 5s play; heuristic, not all clock states"}}
def main(years=YEARS, missing_only=False):
    OUT.mkdir(parents=True,exist_ok=True)
    db=sqlite3.connect(":memory:")
    db.executescript("""CREATE TABLE plays(year INTEGER,week INTEGER,game TEXT,play REAL,off TEXT,def TEXT,down INTEGER,need INTEGER,spot INTEGER,kind TEXT,complete INTEGER,pick INTEGER,sack INTEGER,gain REAL,cpoe REAL,attempt INTEGER,qtr INTEGER,seconds INTEGER,drive TEXT,passer TEXT,receiver TEXT,date TEXT,PRIMARY KEY(game,play)); CREATE INDEX season_idx ON plays(year,off,def); CREATE INDEX game_idx ON plays(game,play); CREATE TABLE chart(game TEXT,play REAL,coverage TEXT,rush INTEGER,PRIMARY KEY(game,play));""")
    successes={};failures={}
    for year in years:
        if missing_only and year != 2026 and (OUT/f'{year}.json').exists():
            continue
        try:
            meta=ingest(db,year);meta["chart_source_rows"]=chart(db,year) if year<2026 else 0
            pack=build(db,year,meta)
            if len(pack['teams'])<24 or not .15<=pack['league']['run_rate']<=.75:
                raise ValueError('Incomplete league snapshot or invalid run rate')
            stamp=datetime.now(timezone.utc).isoformat()
            pack["generated_at"]=stamp
            pack["sources"]=["NFLverse play-by-play: "+ROOT+f"/pbp/play_by_play_{year}.csv.gz"]
            if meta["chart_source_rows"]:pack["sources"].append("Participation: "+("FTN Data" if year>=2023 else "NFL Next Gen Stats")+" via nflverse, CC BY-SA 4.0")
            p=OUT/f"{year}.json";tmp=p.with_suffix(".tmp");tmp.write_text(json.dumps(pack,separators=(",",":"),allow_nan=False));tmp.replace(p)
            successes[str(year)]={"file":p.name,"generated_at":stamp,**meta};print(f"{year}: {meta}",flush=True)
        except Exception as e:
            db.rollback();failures[str(year)]=str(e);print(f"FAILED {year}: {e}",flush=True)
    manifest={"schema":1,"attempted_at":datetime.now(timezone.utc).isoformat(),"published":{},"errors":failures}
    for p in OUT.glob("20*.json"):
        old=json.loads(p.read_text());manifest["published"][str(old["season"])]={"file":p.name,"generated_at":old["generated_at"],**old["meta"]}
    (OUT/"manifest.json").write_text(json.dumps(manifest,indent=2))
    if not successes:raise SystemExit("No newly validated snapshots; previous files preserved.")
def self_test():
    import tempfile
    from unittest.mock import patch
    db=sqlite3.connect(":memory:")
    db.executescript("""CREATE TABLE plays(year INTEGER,week INTEGER,game TEXT,play REAL,off TEXT,def TEXT,down INTEGER,need INTEGER,spot INTEGER,kind TEXT,complete INTEGER,pick INTEGER,sack INTEGER,gain REAL,cpoe REAL,attempt INTEGER,qtr INTEGER,seconds INTEGER,drive TEXT,passer TEXT,receiver TEXT,date TEXT,PRIMARY KEY(game,play)); CREATE INDEX season_idx ON plays(year,off,def); CREATE TABLE chart(game TEXT,play REAL,coverage TEXT,rush INTEGER,PRIMARY KEY(game,play));""")
    fixture=[]
    for i in range(2000):
        k=i%100
        fixture.append({"season_type":"REG","season":"2026","down":"1","ydstogo":"10","yardline_100":"75","week":"1","game_id":"fixture","play_id":str(i+1),"posteam":"BUF","defteam":"NYJ","qb_dropback":"1" if k<65 else "0","play_type":"pass" if k<65 else "run","pass_attempt":"1" if k<60 else "0","complete_pass":"1" if k<40 else "0","interception":"1" if k in (40,41) else "0","sack":"1" if 60<=k<65 else "0","yards_gained":"8" if k<40 else "4" if k>=65 else "0","qtr":"1","quarter_seconds_remaining":"500","drive":"1","passer_player_id":"fixture-qb"})
    with patch(__name__+".download",return_value=iter(fixture)):
        meta=ingest(db,2026)
    assert meta["plays"]==2000
    p=build(db,2026,meta)
    assert p["league"]["attempts"]==1200 and abs(p["league"]["completion"]-2/3)<.0001
    assert p["league"]["runs"]==700 and p["league"]["sack"]>0
    assert p["teams"]["BUF"]["offense"]["n"]==2000
    assert p["players"]["fixture-qb:BUF"]["n"]==1200
    json.dumps(p,allow_nan=False)
    print("Synthetic SQLite ingestion and export self-test passed (not NFL data).")
if __name__=="__main__":
    import argparse
    parser=argparse.ArgumentParser(description='Build real NFLverse calibration snapshots')
    parser.add_argument('--self-test',action='store_true')
    parser.add_argument('--years',nargs='+',type=int,choices=YEARS,default=YEARS)
    parser.add_argument('--missing-only',action='store_true',help='Reuse existing historical season exports; always refresh 2026')
    args=parser.parse_args()
    if args.self_test:self_test()
    else:main(args.years,args.missing_only)
