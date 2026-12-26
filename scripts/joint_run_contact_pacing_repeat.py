"""Serial matched no-hold actual runs, same concepts and viewport. Software only."""
import os,json,statistics
from playwright.sync_api import sync_playwright
import joint_run_contact_touch_audit as q
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
 all_rows=[]
 for w,three in [(320,False),(390,True)]:
  arms={k:[] for k in ['baseline','candidate']}
  for j,case in enumerate([('ZONE','INSIDE ZONE','RIGHT'),('GAP','POWER','RIGHT'),('GAP','COUNTER','LEFT'),('GAP','COUNTER','LEFT'),('GAP','POWER','RIGHT'),('ZONE','INSIDE ZONE','RIGHT')]):
   # Each case isolated; alternate AB/BA to counter warmup and host drift.
   vals={}
   for label in (['baseline','candidate'] if j%2==0 else ['candidate','baseline']):
    r=q.play(b,w,three,q.base if label=='baseline' else q.root,label,play_cases=[case])[0];vals[label]=r;arms[label].append(r)
   assert vals['baseline']['initial']==vals['candidate']['initial'] and vals['baseline']['record']['mesh']==vals['candidate']['record']['mesh'],case
  result={'width':w,'weighted3d':three,'samples':{}}
  for label,rows in arms.items():
   metrics=[r['perf']['frameInterval'] for r in rows]
   result['samples'][label]={'n':sum(r['n'] for r in metrics),'p95_per_play':[r['p95'] for r in metrics],'median_play_p95':statistics.median(r['p95'] for r in metrics),'max':max(r['max'] for r in metrics),'over50':sum(r['over50'] for r in metrics),'worker_ms':[r['perf']['workerCommit']['p95'] if r['perf']['workerCommit'] else None for r in rows]}
  print(json.dumps(result),flush=True);all_rows.append(result)
 (q.out/'pacing-repeat.json').write_text(json.dumps(all_rows,indent=2));b.close()
