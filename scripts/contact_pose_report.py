"""Compare actual live receipts, exact pre-release trajectories, and line facing."""
import json, sys, math, collections
a=json.load(open(sys.argv[1]));b=json.load(open(sys.argv[2]));lookup={(r['day'],r['snap']):r for r in a}
metrics=[collections.Counter(),collections.Counter()];peaks=[0,0];positions=0;result_count=0;outcomes=collections.Counter();max_world_delta=0;exact_clips=0;alignment_variants=[]
def delta(a,b):return abs(math.atan2(math.sin(a-b),math.cos(a-b)))
def summarize(r,arm):
 last={}
 for q in r['draws']:
  if not q['key'].startswith(('ru','ol')):continue
  p=last.get(q['key']);last[q['key']]=q
  if not p or not 0<q['at']-p['at']<=.10:continue
  d=delta(q['yaw'],p['yaw']);rate=d/(q['at']-p['at'])
  metrics[arm]['samples']+=1;metrics[arm]['over30radsec']+=rate>30;metrics[arm]['over12radsec']+=rate>12;peaks[arm]=max(peaks[arm],rate)
for r in b:
 q=lookup[(r['day'],r['snap'])]
 for f in ['concept','cover','seed','spot','actors','record']:assert q[f]==r[f],(f,q[f],r[f])
 assert len(q['fixed'])==len(r['fixed'])
 clip_delta=0
 for x,y in zip(q['fixed'],r['fixed']):
  assert x['at']==y['at'] and x['q']==y['q']
  for role in ['rx','cv','ru','ol']:
   for v,w in zip(x['f'][role],y['f'][role]):
    d=math.hypot(v['x']-w['x'],v['z']-w['z']);clip_delta=max(d,clip_delta);positions+=d==0
  positions+=1
 if clip_delta==0:exact_clips+=1
 else:
  # The normal pre-shift may be partway settled when the tester taps immediately.
  # Do not call these clips exact; quantify actual initial and trajectory differences.
  initial=q['fixed'][0]['f']!=r['fixed'][0]['f']
  assert initial and clip_delta<.06,(r['concept'],initial,clip_delta)
  alignment_variants.append({'concept':r['concept'],'maxWorldDeltaYards':clip_delta})
 max_world_delta=max(max_world_delta,clip_delta)
 summarize(q,0);summarize(r,1);result_count+=1;outcomes[r['record']['result']]+=1
assert result_count>0;assert metrics[0]['over30radsec']>0 and metrics[1]['over30radsec']==0;assert peaks[1]<=11.00001
print(json.dumps({'snaps':result_count,'outcomes':outcomes,'exactWorldPositionSamples':positions,'exactClips':exact_clips,'preAlignmentVariants':alignment_variants,'maxWorldDeltaYards':max_world_delta,'actualLineDrawSamples':[dict(m) for m in metrics],'peakRadPerSec':peaks},indent=2))
