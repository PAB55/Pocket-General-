"""Actual 320/390 mobile gameplay with 3D world foot contacts; same physical receipts."""
import json,os
from pathlib import Path
from playwright.sync_api import sync_playwright
import engine2_modern_art_touch_audit as shared
ROOT=Path(__file__).resolve().parents[1]
BASE=Path(os.environ['BASELINE_ROOT'])
OUT=Path(os.environ['AUDIT_DIR']);OUT.mkdir(parents=True,exist_ok=True)
create=shared.create
def wrap(b,w,q,root=ROOT,**kw):
 return create(b,w,q,root,**kw)
shared.create=wrap
if __name__=='__main__':
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
  for w in (320,390):
   arms={}
   for tag in ('original','art') if w==320 else ('art','original'):
    arms[tag]=shared.play(b,w,tag,BASE if tag=='original' else ROOT)
   a,z=arms['original'],arms['art'];assert a[1]==z[1],(a[1],z[1])
   (OUT/f'world-foot-{w}.json').write_text(json.dumps(arms,indent=2));print('MATCHED',w,len(z[1]),'actual foot lock 3D snaps, exact physical results, Freeze/Film/replay',flush=True)
  b.close()
