"""Extend existing Week-15 NFLverse dropback references with outcome-independent targets.
Usage: python scripts/build_qb_intent_profiles.py PBP.csv.gz ROSTER.csv.gz
Source: official NFLverse CC BY 4.0 files acquired Dec 26, 2026. Week 16 is excluded.
"""
from collections import defaultdict
from pathlib import Path
import csv,gzip,json,math,hashlib,sys
ROOT=Path(__file__).resolve().parents[1];pbp,roster=map(Path,sys.argv[1:3])
PBP_SHA='1adc6a40245cb76dc441b226da8fcd55bec0b4498fce6aba80ece2169521638f'
ROSTER_SHA='ece3274b6eb5966c2fc208a4d118debb6fdce1dfb7882754870fa32c211e1c9f'
assert hashlib.sha256(pbp.read_bytes()).hexdigest()==PBP_SHA
assert hashlib.sha256(roster.read_bytes()).hexdigest()==ROSTER_SHA
profile=json.loads((ROOT/'data/profiles/2026.json').read_text())['profile'];by_id={v:k for k,v in profile['qbIds'].items()}
outFile=ROOT/'data/qb-playstyle-2026.js'
existing=json.loads(outFile.read_text().removeprefix('window.PG_QB_PLAYSTYLE=').rstrip().rstrip(';'))
roles=defaultdict(set)
for r in csv.DictReader(gzip.open(roster,'rt')):
 if r['gsis_id'] not in ('','NA'):roles[r['gsis_id']].add(r['position'])
events=defaultdict(list)
def cat8(r):
 if r['sack']=='1':return 0,None
 if r['qb_scramble']=='1':return 1,None
 rec=r['receiver_player_id']
 if rec in ('','NA'):return 2,None
 d=float(r['air_yards']);assert math.isfinite(d)
 assert len(roles[rec])==1,(rec,roles[rec])
 if roles[rec]=={'RB'} and d<10:return 3,d
 return 4+(0 if d<0 else 1 if d<10 else 2 if d<20 else 3),d
for r in csv.DictReader(gzip.open(pbp,'rt')):
 if r['season_type']!='REG' or int(r['week'] or 99)>15 or r['two_point_attempt']!='0' or r['qb_dropback']!='1' or r['qb_spike']!='0':continue
 pid=r['rusher_player_id'] if r['qb_scramble']=='1' else r['passer_player_id']
 c,d=cat8(r);old=3 if r['interception']=='1' else c if c<3 else c+1
 events[pid].append((int(r['week']),r['game_id'],int(r['play_id']),old,c,d))
for e in events.values():e.sort()
assert sum(map(len,events.values()))==16406
def summary(data):
 n=len(data);old=[0]*9;new=[0]*8;ds=[]
 for w,g,p,o,c,d in data:
  old[o]+=1;new[c]+=1
  if d is not None:ds.append(d)
 return {'n':n,'old':old,'counts':new,'mean':sum(ds)/len(ds) if ds else None}
for name,r in existing['refs'].items():
 a=summary(events[r['id']]);assert a['old']==r['counts'],name
 assert a['n']==r['n'] and abs(a['mean']-r['mean'])<1e-5,name
 r['intentCounts']=a['counts']
train={pid:summary([e for e in ev if e[0]<=10]) for pid,ev in events.items() if pid in by_id and sum(e[0]<=10 for e in ev)>=150}
def rank(sample):
 def key(pid):
  ref=train[pid]
  return (sum(abs(a/sample['n']-b/ref['n']) for a,b in zip(sample['counts'],ref['counts'])),abs(sample['mean']-ref['mean']) if sample['mean'] is not None and ref['mean'] is not None else 0,by_id[pid])
 return sorted(train,key=key)
def validate(block):
 n=top1=top3=0
 for pid in train:
  held=[e for e in events[pid] if e[0]>10]
  for i in range(0,len(held)-block+1,block):
   r=rank(summary(held[i:i+block]));n+=1;top1+=r[0]==pid;top3+=pid in r[:3]
 return {'block':block,'samples':n,'fullTop1':top1,'fullTop3':top3}
holdout={'trainWeeks':[1,10],'testWeeks':[11,15],'trainProfiles':len(train),'testBlocks':[validate(5),validate(20)]}
assert [(r['samples'],r['fullTop1'],r['fullTop3']) for r in holdout['testBlocks']]==[(726,40,110),(171,7,21)]
existing['intentVersion']=1
existing['intentSource']={'source':'NFLverse CC BY 4.0','week':15,'pbpSha256':PBP_SHA,'rosterSha256':ROSTER_SHA,'previous36ProfilesExactlyReconciled':True,'excludedPartialWeek16':True}
existing['intentHoldout']=holdout
outFile.write_text('window.PG_QB_PLAYSTYLE='+json.dumps(existing,ensure_ascii=True,separators=(',',':'))+';\n')
print(json.dumps({'refs':len(existing['refs']),'intentSource':existing['intentSource'],'holdout':holdout}))
