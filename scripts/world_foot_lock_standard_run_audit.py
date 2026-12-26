"""Actual no-hold standard-renderer Coach runs at matched fixed 1.50x."""
import os,json,sys
from pathlib import Path
from playwright.sync_api import sync_playwright
import engine2_modern_art_touch_audit as s
ROOT=Path(__file__).resolve().parents[1];BASE=Path(sys.argv[1]);OUT=Path(os.environ['AUDIT_DIR'])
def run(b,root,w,label):
 q='?drive3d=1&engine2surface=regular&drivepacing=fixed&engine2camera=classic'
 c,p,errors=s.create(b,w,q,root);p.wait_for_function("freezeTest().backend==='gpu-field'")
 btn=lambda x:p.get_by_role('button',name=x,exact=True)
 p.evaluate('PGPerf.reset()');rows=[]
 for n,(family,call,direction) in enumerate([('ZONE','INSIDE ZONE','RIGHT'),('ZONE','OUTSIDE ZONE','LEFT'),('GAP','POWER','RIGHT')]):
  p.wait_for_function("freezeTest().phase==='pre'&&freezeTest().settled")
  for name in ['RUN BALL',family,call,direction,'SNAP BALL']:btn(name).tap()
  p.wait_for_function("freezeTest().phase==='post'",timeout=45000)
  st=p.evaluate('freezeTest()');assert st['record']['result']=='HANDOFF' and st['active']==['gpu-field'],st
  rows.append({k:st[k] for k in ('scenario','seed','record','stats','rating')})
  if n!=2:btn('NEXT SNAP').tap()
 perf=p.evaluate('PGPerf.snapshot()');print(label,w,perf['frameInterval'],perf['draw'],flush=True)
 assert not errors,errors
 c.close();return rows,perf
if __name__=='__main__':
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
  for w in (320,390):
   out={}
   for k in ('base','candidate') if w==320 else ('candidate','base'):out[k]=run(b,ROOT if k=='candidate' else BASE,w,k)
   assert out['base'][0]==out['candidate'][0],out
   (OUT/f'world-lock-standard-run-{w}.json').write_text(json.dumps(out,indent=2));print('MATCHED STANDARD',w,'actual 3 designed runs no time hold',flush=True)
  b.close()
