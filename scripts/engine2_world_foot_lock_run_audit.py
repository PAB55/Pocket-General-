"""Actual no-hold Coach runner paths, fixed density; compare physical receipts and JS stage timings."""
import os,json,sys
from pathlib import Path
from playwright.sync_api import sync_playwright
import engine2_no_hold_run_pacing_audit as a
ROOT=Path(__file__).resolve().parents[1];BASE=Path(sys.argv[1])
create=a.s.create
def wrap(b,w,q,root,**kw):
 return create(b,w,q,root,**kw)
a.s.create=wrap
if __name__=='__main__':
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
  for w in (320,390):
   out={}
   for k in ('base','candidate') if w==320 else ('candidate','base'):out[k]=a.run(b,ROOT if k=='candidate' else BASE,w,k)
   assert out['base'][0]==out['candidate'][0],out
   (a.OUT/f'world-lock-run-{w}.json').write_text(json.dumps(out,indent=2))
   print('MATCHED',w,'3 actual no-hold designed runs, exact results/EPA/stats',flush=True)
  b.close()
