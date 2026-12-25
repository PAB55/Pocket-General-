"""Read authorized NFLverse Week15 snapshot, clean punts only; chronological holdout."""
import csv,gzip,json,hashlib,collections,statistics,math,bisect,sys
from pathlib import Path
p=Path(sys.argv[1]);out=Path(sys.argv[2])
sha=hashlib.sha256(p.read_bytes()).hexdigest()
assert sha=='299b4366c50f2f30e588ee34bbbea66e95376fe4eae440b52ae0eaf25191048c'
def integer(v):
 try:
  n=float(v)
  return int(n) if math.isfinite(n) and n.is_integer() else None
 except (ValueError,TypeError):return None
def flag(x,k):return integer(x.get(k))
with gzip.open(p,'rt') as f:
 rows=list(csv.DictReader(f))
# No reconstructing missed catches/blocked kicks/penalties or return TDs; field-position only.
excluded=collections.Counter();clean=[];mismatch=[]
for i,x in enumerate(rows):
 if flag(x,'punt_attempt')!=1 or integer(x.get('week')) is None or x.get('season_type')!='REG':continue
 if x['play_type']!='punt':excluded['non-punt/no-play']+=1;continue
 if any(flag(x,k)!=0 for k in ['punt_blocked','penalty','fumble','fumble_lost','return_touchdown']):excluded['blocked/penalty/fumble/TD/unknown']+=1;continue
 y=integer(x['yardline_100']);d=integer(x['kick_distance']);r=integer(x['return_yards']);t=flag(x,'touchback')
 if y is None or not 1<=y<=99 or d is None or d<0 or d>110 or r is None or not -110<=r<=110 or t not in (0,1):excluded['missing fields']+=1;continue
 recv=20 if t else y-d+r
 if not 1<=recv<=99:excluded['derived outside field']+=1;continue
 # Validate receiving placement from the next actual scrimmage in same game,
 # before another event or a penalty; exclude half/end-game without such a snap.
 nxt=None
 for j in range(i+1,min(len(rows),i+15)):
  z=rows[j]
  if z['game_id']!=x['game_id'] or z.get('game_half')!=x.get('game_half'):break
  if z.get('play_type') in ['punt','kickoff','field_goal','extra_point'] or flag(z,'penalty')==1:break
  if z.get('play_type') in ['run','pass','qb_kneel','qb_spike'] and z.get('posteam') and integer(z.get('yardline_100')) is not None:
   nxt=z;break
 if not nxt or nxt['posteam']!=x['defteam']:excluded['no clean next possession']+=1;continue
 observed=100-integer(nxt['yardline_100'])
 if recv!=observed:
  excluded['placement mismatch']+=1
  if len(mismatch)<12:mismatch.append({'game':x['game_id'],'play':x['play_id'],'derived':recv,'observed':observed,'touchback':t,'desc':x['desc']})
  continue
 clean.append({'week':integer(x['week']),'spot':100-y,'recv':recv,'touchback':t,'net':y-recv})
bounds=[(1,20),(21,35),(36,50),(51,60),(61,70),(71,80),(81,99)]
bucket=lambda s:next((i for i,(a,b) in enumerate(bounds) if a<=s<=b),None)
train=[x for x in clean if x['week']<=12];held=[x for x in clean if 13<=x['week']<=15]
groups=collections.defaultdict(list)
for x in train:groups[bucket(x['spot'])].append(x)
baseline=lambda s:20 if s+40>=100 else max(1,min(99,100-s-40))
# Predeclared data alternatives: receiving-spot empirical distribution or
# net-distance empirical samples at the new kick spot, with true observed
# touchback event retained. Model clean punts only.
def pred(x,method):
 a=groups[bucket(x['spot'])]
 if method=='uniform35-50':
  return [20 if x['spot']+net>=100 else max(1,min(99,100-x['spot']-net)) for net in range(35,51) for _ in range(1 if net in (35,50) else 2)]
 if len(a)<25:return [baseline(x['spot'])]
 if method=='same-band-spot':return [q['recv'] for q in a]
 if method=='same-band-net':return [20 if q['touchback'] else max(1,min(99,100-x['spot']-q['net'])) for q in a]
 if method=='same-band-net-valid':
  valid=[20 if q['touchback'] else 100-x['spot']-q['net'] for q in a if q['touchback'] or 1<=100-x['spot']-q['net']<=99]
  return valid if len(valid)>=25 else [baseline(x['spot'])]
 return [baseline(x['spot'])]
def crps(samples,y):
 a=sorted(samples);n=len(a)
 return sum(abs(x-y) for x in a)/n-sum((2*i-n+1)*x for i,x in enumerate(a))/(n*n)
def assess(rows,method):
 if not rows:return {}
 err=[];cs=[];inside=[];deep=[];median=[];means=[]
 for x in rows:
  arr=pred(x,method)
  m=statistics.median(arr);mean=statistics.mean(arr);err.append(abs(m-x['recv']));cs.append(crps(arr,x['recv']))
  inside.append((sum(v<20 for v in arr)/len(arr)-int(x['recv']<20))**2)
  deep.append((sum(v<=10 for v in arr)/len(arr)-int(x['recv']<=10))**2)
  median.append(m);means.append(mean)
 return {k:round(statistics.mean(v),4) for k,v in {'medianMAE':err,'CRPS':cs,'inside20Brier':inside,'inside10Brier':deep,'predMedian':median,'predMean':means}.items()}
held=[x for x in held if x['spot']<58]
methods=['uniform35-50','same-band-net-valid']
report={'sourceSHA256':sha,'clean':len(clean),'train':len(train),'heldout':len(held),'excluded':dict(excluded),'mismatchExamples':mismatch,'buckets':[],'heldAll':{m:assess(held,m) for m in methods}}
for i,lohi in enumerate(bounds):
 a=groups[i];b=[x for x in held if bucket(x['spot'])==i]
 report['buckets'].append({'spot':lohi,'train':len(a),'held':len(b),'trainMedian':statistics.median([x['recv'] for x in a]) if a else None,'heldMedian':statistics.median([x['recv'] for x in b]) if b else None,'trainTouchback':sum(x['touchback'] for x in a),'heldTouchback':sum(x['touchback'] for x in b),'metrics':{m:assess(b,m) for m in methods}})
# Compact empirical joint distribution: actual receiving spot and touchback event only. No player identities.
report['table']=[{'minSpot':lo,'maxSpot':hi,'n':len(groups[i]),'samples':[{'net':k[0],'touchback':k[1],'count':v} for k,v in sorted(collections.Counter((q['net'] if not q['touchback'] else 0,q['touchback']) for q in groups[i]).items())]} for i,(lo,hi) in enumerate(bounds) if len(groups[i])>=25]
out.write_text(json.dumps(report,indent=2));print(json.dumps({k:v for k,v in report.items() if k not in ['table','mismatchExamples']},indent=2))
