"""Quantify actual renderer facing in controlled live vs recorded replay."""
import json,math,collections,sys
a=json.load(open(sys.argv[1]));b=json.load(open(sys.argv[2])); lookup={(r['day'],r['snap']):r for r in a}
def delta(a,b):return abs(math.atan2(math.sin(a-b),math.cos(a-b)))
def analyze(r):
 rows=r['controlled'];p={(x['mode'],round(x['at'],6),x['key']):x for x in rows}
 diffs=[]
 for (m,t,k),x in p.items():
  if m!='live' or ('film',t,k) not in p:continue
  q=p['film',t,k]
  assert x['pos']==q['pos'],(k,t,x['pos'],q['pos'])
  if not x['tackle'] and not q['tackle']:diffs.append(delta(x['bodyYaw'],q['bodyYaw']))
 turns=collections.defaultdict(list);rates=[]
 for x in rows:turns[x['mode'],x['key']].append(x)
 for (m,k),f in turns.items():
  if m!='live':continue
  for x,y in zip(f,f[1:]):
   if x['tackle'] or y['tackle']:continue
   rates.append(delta(x['bodyYaw'],y['bodyYaw'])/(y['at']-x['at']))
 return {'pairedPoses':len(diffs),'maxLiveReplayYaw':max(diffs,default=0),'yawMismatches':sum(d>1e-8 for d in diffs),'peakRate':max(rates,default=0),'over12radsec':sum(x>12 for x in rates)}
out=[]
for r in b:
 q=lookup[(r['day'],r['snap'])];assert r['record']==q['record'],(r['record'],q['record'])
 if r['controlled'] and q['controlled']:
  x,y=analyze(q),analyze(r)
  assert y['maxLiveReplayYaw']<1e-8 and y['peakRate']<=11.000001,(r['scenario'],y)
  out.append({'concept':r['scenario'],'result':r['record']['result'],'baseline':x,'candidate':y})
print(json.dumps({'matchedSnaps':len(b),'controlledContinuedSnaps':len(out),'cases':out},indent=2))
