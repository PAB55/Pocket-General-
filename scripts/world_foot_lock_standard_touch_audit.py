"""Actual standard renderer baseline versus world-contact animation at fixed release."""
import os,sys,json
from pathlib import Path
from playwright.sync_api import sync_playwright
import engine2_modern_art_touch_audit as shared
ROOT=Path(__file__).resolve().parents[1];BASE=Path(sys.argv[1]);OUT=Path(os.environ['AUDIT_DIR']);OUT.mkdir(parents=True,exist_ok=True)
def run(b,w,root,tag):
 q=''
 c,p,errors=shared.create(b,w,q,root)
 btn=lambda n:p.get_by_role('button',name=n,exact=True)
 p.wait_for_function("freezeTest().backend==='gpu-field'")
 p.evaluate('PGPerf.reset()');p.evaluate('armFreezeTest',1.05);btn('SNAP BALL').tap()
 p.wait_for_function("freezeTest().ready&&freezeTest().phase==='live'",timeout=25000)
 p.locator('#vfield').scroll_into_view_if_needed();st=p.evaluate('freezeTest()')
 p.locator('.broadcast').screenshot(path=str(OUT/f'standard-{tag}-{w}-live.png'))
 planned=p.evaluate('auditCompletedChoice()');target=next(x for x in st['targets'] if x['i']==planned['i']);p.touchscreen.tap(target['x'],target['y']);p.wait_for_function("freezeTest().phase==='choose'")
 assert p.evaluate('freezeTest().release')==1.05
 p.locator('#vactions [data-pass-style='+planned['type']+']').tap();p.evaluate('releaseHeldClock()')
 p.wait_for_function("freezeTest().phase==='post'",timeout=45000)
 r=p.evaluate('freezeTest()');assert r['active']==['gpu-field'] and r['record']['result']=='COMPLETE',r
 btn('Compare every throw').tap();assert p.get_by_role('region',name='Every throw at your release').locator('button[data-pass-type]').count()==15
 assert p.evaluate('freezeTest().record')==r['record']
 p.locator('#vplay').tap();p.wait_for_function("freezeTest().phase==='film'&&freezeTest().t>=.1")
 p.wait_for_function("document.getElementById('vplay').textContent==='PLAY REPLAY'",timeout=45000);assert p.evaluate('freezeTest().record')==r['record']
 assert not errors,errors
 rows={k:r[k] for k in ['scenario','seed','record','stats','rating']}
 print(tag,w,rows['record'],p.evaluate('PGPerf.snapshot().frameInterval'),flush=True)
 c.close();return rows
if __name__=='__main__':
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
  for w in (320,390):
   out={}
   for tag in ('base','candidate') if w==320 else ('candidate','base'):
    out[tag]=run(b,w,BASE if tag=='base' else ROOT,tag)
   assert out['base']==out['candidate'],out
   print('MATCHED STANDARD',w,'exact catch, Freeze, Film15, replay',flush=True)
  b.close()
