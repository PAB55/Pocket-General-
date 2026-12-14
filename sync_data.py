"""Import regular-season Next Gen Stats (2018–2026).
Install nflreadpy first: python -m pip install nflreadpy
"""
from collections import defaultdict
from pathlib import Path
import math, json, re, datetime
YEARS=range(2018,2027)
FIELDS={'passing':['avg_time_to_throw','aggressiveness','avg_intended_air_yards','completion_percentage_above_expectation','passer_rating'], 'receiving':['avg_separation','catch_percentage','avg_air_distance','avg_yac_above_expectation']}

def numeric(v):
    try:
        n=float(v)
        return n if math.isfinite(n) else None
    except (TypeError,ValueError): return None

def clean(s):
    return re.sub(r"[^\w .’\-']", '', str(s or ''), flags=re.UNICODE).strip()

def weighted(rows,field,weight):
    pairs=[(numeric(r.get(field)),numeric(r.get(weight))) for r in rows]
    pairs=[(x,w) for x,w in pairs if x is not None and w is not None and w>0]
    return round(sum(x*w for x,w in pairs)/sum(w for _,w in pairs),3) if pairs else None

def build(passing,receiving):
    out={}
    for y in YEARS:
        groups={k:defaultdict(list) for k in FIELDS}; weeks=[]
        for k,rows in [('passing',passing),('receiving',receiving)]:
            for r in rows:
                w=numeric(r.get('week'))
                if numeric(r.get('season'))!=y or r.get('season_type')!='REG' or w is None or not 1<=w<=18: continue
                ident=r.get('player_gsis_id'); name=clean(r.get('player_display_name'))
                if not ident or not name: continue
                groups[k][str(ident)].append(r); weeks.append(int(w))
        if not weeks: continue
        qbs={}; teams={}; rec=defaultdict(list)
        for k,players in groups.items():
            weight='attempts' if k=='passing' else 'targets'
            for ident,rows in players.items():
                n=sum(numeric(r.get(weight)) or 0 for r in rows)
                if n<(50 if k=='passing' else 15): continue
                last=max(rows,key=lambda r: numeric(r.get('week')) or 0)
                name=clean(last['player_display_name']); team=clean(last.get('team_abbr')); pos=clean(last.get('player_position'))
                vals=[weighted(rows,f,weight) for f in FIELDS[k]]
                if any(v is None for v in vals): continue
                if k=='passing':
                    if name in qbs: name+=' '+ident
                    qbs[name]=vals+[1,7.2]; teams[name]=team
                elif team and pos in ('WR','TE','RB'):
                    rec[team].append({'id':ident,'pos':pos,'targets':n,'values':[name]+vals+[8.7 if pos=='TE' else 9.5]})
        if qbs and rec:
            out[str(y)]={'qbs':dict(sorted(qbs.items())), 'qbTeams':teams,'receivers':{t:sorted(p,key=lambda x:-x['targets']) for t,p in rec.items()},'last_week':max(weeks)}
    return {'seasons':out,'imported_at':datetime.datetime.now(datetime.timezone.utc).isoformat(),'source':'nflverse Next Gen Stats regular-season weekly records; attempt/target weighted; minimum 50 attempts / 15 targets'}

def main():
    import nflreadpy as nfl
    rows={}
    for k in FIELDS:
        print('Downloading',k,flush=True)
        rows[k]=nfl.load_nextgen_stats(list(YEARS),stat_type=k).to_dicts()
    data=build(rows['passing'],rows['receiving'])
    missing=set(map(str,YEARS))-set(data['seasons'])
    if missing: raise RuntimeError('Missing qualifying data for seasons '+', '.join(sorted(missing))+'; existing game unchanged')
    p=Path(__file__).with_name('index.html'); html=p.read_text(encoding='utf-8')
    payload=json.dumps(data,ensure_ascii=True,allow_nan=False).replace('<','\\u003c')
    html,n=re.subn(r'window\.PG_DATA = .*?; /\* PG_DATA_SLOT \*/',lambda _: 'window.PG_DATA = '+payload+'; /* PG_DATA_SLOT */',html,count=1,flags=re.S)
    if n!=1: raise RuntimeError('Data slot missing')
    tmp=p.with_suffix('.tmp');tmp.write_text(html,encoding='utf-8');tmp.replace(p)
    for y,v in data['seasons'].items(): print(y,'through week',v['last_week'],len(v['qbs']),'QB profiles',sum(map(len,v['receivers'].values())),'receivers')
if __name__=='__main__':main()
