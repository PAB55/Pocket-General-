"""Build a 2026 QB throwing-depth reference from the already acquired NFLverse snapshot.
Usage: python scripts/build_qb_depth_profiles.py /path/to/play_by_play_2026.csv.gz
"""
import csv, gzip, hashlib, json, math, sys
from collections import defaultdict
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
src=Path(sys.argv[1])
with src.open('rb') as f: sha=hashlib.file_digest(f,'sha256').hexdigest()
assert sha=='299b4366c50f2f30e588ee34bbbea66e95376fe4eae440b52ae0eaf25191048c', 'Unexpected source snapshot'
profile=json.loads((ROOT/'data/profiles/2026.json').read_text())['profile']
by_id={v:k for k,v in profile['qbIds'].items()}
samples=defaultdict(list)
results=defaultdict(lambda:[0,0,0,0,0])
with gzip.open(src,'rt') as f:
 for r in csv.DictReader(f):
  if r['season_type']!='REG' or int(r['week'] or 99)>15 or r['play_type'] not in ('pass','qb_spike') or r['sack']!='0' or r['two_point_attempt']!='0' or r['pass_attempt']!='1' or r['passer_player_id'] in ('','NA'):continue
  pid=r['passer_player_id']; y=r['passing_yards']; vals=[1,int(r['complete_pass']=='1'),int(float(y)) if y not in ('','NA') else 0,int(r['pass_touchdown']=='1'),int(r['interception']=='1')]
  for i,v in enumerate(vals):results[pid][i]+=v
  if r['qb_spike']!='0' or r['receiver_player_id'] in ('','NA'):continue
  try: d=float(r['air_yards'])
  except ValueError:continue
  if math.isfinite(d):samples[r['passer_player_id']].append(d)
def band(d):return 0 if d<0 else 1 if d<10 else 2 if d<20 else 3
refs={}
for pid,depths in samples.items():
 if len(depths)<50 or pid not in by_id:continue
 n=by_id[pid]; counts=[0]*4
 for d in depths:counts[band(d)]+=1
 a,c,y,td,ints=results[pid]
 clamp=lambda x:max(0,min(2.375,x))
 rating=100/6*sum(map(clamp,[(c/a-.3)*5,(y/a-3)*.25,td/a*20,2.375-ints/a*25]))
 refs[n]={'id':pid,'team':profile['qbTeams'][n],'n':len(depths),'counts':counts,'mean':round(sum(depths)/len(depths),6),'outcome':{'attempts':a,'completions':c,'passYds':y,'td':td,'picks':ints,'rating':round(rating,5)}}
out={'season':2026,'week':15,'source':'NFLverse play-by-play (CC BY 4.0)','url':'https://github.com/nflverse/nflverse-data/releases/download/pbp/play_by_play_2026.csv.gz','sha256':sha,'minTargets':50,'totalTargeted':sum(map(len,samples.values())),'qualifiedPlayers':sum(len(x)>=50 for x in samples.values()),'excludedQualified':[{'id':pid,'n':len(x),'reason':'No verified GSIS identity in stored NGS profile pack'} for pid,x in samples.items() if len(x)>=50 and pid not in by_id],'joinedTargets':sum(r['n'] for r in refs.values()),'bands':['Behind LOS','0–9 yd','10–19 yd','20+ yd'],'refs':dict(sorted(refs.items()))}
assert out['totalTargeted']==13920 and out['qualifiedPlayers']==51 and len(refs)==50
(ROOT/'data/qb-depth-2026.js').write_text('window.PG_QB_DEPTH='+json.dumps(out,ensure_ascii=True,separators=(',',':'))+';\n')
print({k:v for k,v in out.items() if k!='refs'})
