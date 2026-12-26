"""Actual no-clock-hold designed runs, matched 3D rendered surfaces; software browser only."""
import os,sys,json
from pathlib import Path
from playwright.sync_api import sync_playwright
import engine2_modern_art_touch_audit as s
BASE=Path(sys.argv[1]); CAND=Path(__file__).resolve().parents[1]
OUT=Path(os.environ['AUDIT_DIR']);OUT.mkdir(parents=True,exist_ok=True)
def run(b,root,w,label):
 c,p,errors=s.create(b,w,'?drive3d=1&engine2surface=shared&engine2mesh=resident&engine2asset=skinnedteam&drivepacing=fixed&engine2camera=classic',root)
 p.wait_for_function("residentStats().team&&residentStats().stats.skinActors===22")
 btn=lambda x:p.get_by_role('button',name=x,exact=True)
 p.evaluate('PGPerf.reset()')
 rows=[]
 for n,(family,call,direction) in enumerate([('ZONE','INSIDE ZONE','RIGHT'),('ZONE','OUTSIDE ZONE','LEFT'),('GAP','POWER','RIGHT')]):
  p.wait_for_function("freezeTest().phase==='pre'&&freezeTest().settled")
  for name in ['RUN BALL',family,call,direction,'SNAP BALL']:btn(name).tap()
  p.wait_for_function("freezeTest().phase==='post'",timeout=40000)
  state=p.evaluate('freezeTest()');assert state['record']['result']=='HANDOFF' and state['active']==['gpu-engine2-preview'],state
  rows.append({k:state[k] for k in ('scenario','seed','record','stats','rating')})
  if n!=2:btn('NEXT SNAP').tap()
 p.wait_for_function("residentStats().team&&residentStats().stats.skinActors===22")
 stats=p.evaluate('residentStats()')
 perf=stats['perf']; print(label,w,'ACTUAL NO-HOLD',json.dumps({'frames':perf['frameInterval'],'draw':perf['draw'],'submit':perf['previewStages']['submit'],'surfaces':perf['surfaces'],'mesh':stats['stats']}),flush=True)
 assert not errors,errors
 c.close()
 return rows,stats
if __name__=='__main__':
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
  for w in (320,390):
   result={}
   for label in (('base','candidate') if w==320 else ('candidate','base')):
    result[label]=run(b,BASE if label=='base' else CAND,w,label)
   assert result['base'][0]==result['candidate'][0],result
   (OUT/f'no-hold-{w}.json').write_text(json.dumps(result,indent=2))
   print('MATCHED',w,len(result['base'][0]),'actual designed runs, no time hold, exact events, EPA and stats',flush=True)
  b.close()
