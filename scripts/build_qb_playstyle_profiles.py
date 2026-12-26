"""Rebuild NFLverse QB dropback references from acquired W15 2026 PBP/roster snapshots.
Usage: python scripts/build_qb_playstyle_profiles.py PBP.csv.gz ROSTER.csv.gz
"""
import csv,gzip,hashlib,json,math,sys
from collections import defaultdict,Counter
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
PBP,ROSTER=map(Path,sys.argv[1:3])
def digest(p):
 with p.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
PBP_SHA='299b4366c50f2f30e588ee34bbbea66e95376fe4eae440b52ae0eaf25191048c'
ROSTER_SHA='ede7b3a1b23df556c75aedf774495dcb57b1fee24c845c21c0b559f0d0034fa6'
assert digest(PBP)==PBP_SHA and digest(ROSTER)==ROSTER_SHA,'Unexpected source snapshot'
profile=json.loads((ROOT/'data/profiles/2026.json').read_text())['profile']
by_id={v:k for k,v in profile['qbIds'].items()}
roles=defaultdict(set)
for r in csv.DictReader(gzip.open(ROSTER,'rt')):
 if r['gsis_id'] not in ('','NA'):roles[r['gsis_id']].add(r['position'])
events=defaultdict(list);results=defaultdict(lambda:[0]*5)
labels=['Sack','Scramble','Other untargeted pass','Interception','Short RB target','Other behind LOS','Other 0–9 yd','10–19 yd','20+ yd']
def band(d):return 0 if d<0 else 1 if d<10 else 2 if d<20 else 3
def category(r):
 if r['sack']=='1':return 0,None
 if r['qb_scramble']=='1':return 1,None
 receiver=r['receiver_player_id'];d=None
 if receiver not in ('','NA'):
  assert len(roles[receiver])==1
  d=float(r['air_yards']);assert math.isfinite(d)
 if r['interception']=='1':return 3,d
 if d is None:return 2,None
 if roles[receiver]=={'RB'} and d<10:return 4,d
 return 5+band(d),d
for r in csv.DictReader(gzip.open(PBP,'rt')):
 if r['season_type']!='REG' or int(r['week'] or 99)>15 or r['two_point_attempt']!='0':continue
 w=int(r['week'])
 if r['play_type'] in ('pass','qb_spike') and r['sack']=='0' and r['pass_attempt']=='1' and r['passer_player_id'] not in ('','NA'):
  pid=r['passer_player_id']; y=r['passing_yards'];vals=[1,int(r['complete_pass']=='1'),int(float(y)) if y not in ('','NA') else 0,int(r['pass_touchdown']=='1'),int(r['interception']=='1')]
  for i,v in enumerate(vals):results[pid][i]+=v
 if r['qb_dropback']!='1' or r['qb_spike']!='0':continue
 pid=r['rusher_player_id'] if r['qb_scramble']=='1' else r['passer_player_id']
 assert pid not in ('','NA')
 cat,d=category(r);events[pid].append((w,r['game_id'],int(r['play_id']),cat,d))
for ev in events.values():ev.sort(key=lambda e:e[:3])
def summary(ev):
 n=len(ev);counts=[0]*9;depth=[0]*4;ds=[]
 for *_,cat,d in ev:
  counts[cat]+=1
  if d is not None:depth[band(d)]+=1;ds.append(d)
 return {'n':n,'counts':counts,'targetN':len(ds),'depth':depth,'mean':round(sum(ds)/len(ds),6) if ds else None}
def outcome(pid):
 a,c,y,t,i=results[pid];cl=lambda x:max(0,min(2.375,x))
 return {'attempts':a,'completions':c,'passYds':y,'td':t,'picks':i,'rating':round(100/6*sum(map(cl,[(c/a-.3)*5,(y/a-3)*.25,t/a*20,2.375-i/a*25])),5)}
def rank(sample,refs,full=True):
 key='counts' if full else 'depth';den='n' if full else 'targetN'
 if not sample[den]:return []
 def gap(r):return 50*sum(abs(a/sample[den]-b/r[den]) for a,b in zip(sample[key],r[key]))
 return sorted(refs,key=lambda p:(gap(refs[p]),abs(sample['mean']-refs[p]['mean']) if sample['mean'] is not None and refs[p]['mean'] is not None else 0,by_id[p]))
refs={}
for pid,ev in events.items():
 if len(ev)<150 or pid not in by_id:continue
 name=by_id[pid];refs[name]={'id':pid,'team':profile['qbTeams'][name],**summary(ev),'outcome':outcome(pid)}
assert sum(map(len,events.values()))==16406
train={pid:summary([e for e in ev if e[0]<=10]) for pid,ev in events.items() if pid in by_id and sum(e[0]<=10 for e in ev)>=150}
def validation(block):
 n=top1=top3=depth1=depth3=depthn=0;owners=set()
 for pid in train:
  held=[e for e in events[pid] if e[0]>10]
  for i in range(0,len(held)-block+1,block):
   sample=summary(held[i:i+block]);r=rank(sample,train);n+=1;owners.add(pid);top1+=r[0]==pid;top3+=pid in r[:3]
   d=rank(sample,train,False)
   if d:depthn+=1;depth1+=d[0]==pid;depth3+=pid in d[:3]
 return {'block':block,'samples':n,'passers':len(owners),'fullTop1':top1,'fullTop3':top3,'depthSamples':depthn,'depthTop1':depth1,'depthTop3':depth3}
holdout={'trainWeeks':[1,10],'testWeeks':[11,15],'trainProfiles':len(train),'testBlocks':[validation(5),validation(20)]}
out={'season':2026,'week':15,'source':'NFLverse CC BY 4.0','pbpSha256':PBP_SHA,'rosterSha256':ROSTER_SHA,'minDropbacks':150,'totalDropbacks':sum(map(len,events.values())),'qualified':sum(len(e)>=150 for e in events.values()),'joinedDropbacks':sum(v['n'] for v in refs.values()),'labels':labels,'refs':dict(sorted(refs.items())),'holdout':holdout}
(ROOT/'data/qb-playstyle-2026.js').write_text('window.PG_QB_PLAYSTYLE='+json.dumps(out,ensure_ascii=True,separators=(',',':'))+';\n')
print(json.dumps({k:v for k,v in out.items() if k!='refs'},indent=2))
