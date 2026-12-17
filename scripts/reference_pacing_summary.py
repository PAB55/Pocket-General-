import collections,json,statistics,sys
d=collections.defaultdict(dict)
for l in open(sys.argv[1]):
 r=json.loads(l); d[r['width'],r['arm']][r['snap']]=r
def p95(a):
 s=sorted(a); return s[int(.95*(len(s)-1))]
def median(a):return round(statistics.median(a),2)
def details(recs):
 t=[r['timing'] for r in recs];live=[]
 for r in recs:
  draws=r['timing']['draws'];live.extend(q[0]-p[0] for p,q in zip(draws,draws[1:]) if p[2]==q[2]=='live')
 return {'first_cold_ms':round(t[0]['draws'][0][0],2),'first_warm_p50_ms':median([w['draws'][0][0] for w in t[1:]]),'live_p95_ms':round(p95(live),2),'live_p50_ms':median(live),'ref_launch_cost_p50_ms':median([k['ref'][0][1] for k in t]),'ref_start_after_first_draw':sum(w['ref'][0][0]>w['draws'][0][0] for w in t),'live_samples':len(live),'benchmark':recs[-1]['result']['report']['benchmark'],'post':recs[-1]['result']['report']['postPlay'],'worker':recs[-1]['result']['report']['referenceWorker']}
for width in sorted({a for a,b in d}):
 u=d[width,'baseline'];v=d[width,'deferred']
 if len(u)!=5 or len(v)!=5:continue
 fields=['outcome','gain','epa','rating','benchmark']
 mismatch={i:{k:[u[i]['result'].get(k),v[i]['result'].get(k)] for k in fields if u[i]['result'].get(k)!=v[i]['result'].get(k)} for i in u}
 print(json.dumps({'width':width,'baseline':details(list(u.values())),'deferred':details(list(v.values())),'mismatch':{i:x for i,x in mismatch.items() if x}},sort_keys=True))
