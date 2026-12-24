"""Match one previously timing-dependent option through actual touch controls."""
import os,json
from pathlib import Path
from playwright.sync_api import sync_playwright
import daily_calibration_boot_audit as audit
shared=audit.shared
ROOT=Path(__file__).resolve().parents[1]
def play(b,w,root,warm,three=False):
 q='?engine2=1&engine2surface=shared&engine2mesh=weighted' if three else ''
 c,p,errors=shared.create(b,w,q,root)
 if warm:
  p.wait_for_function('!!calibrationBoot().available')
  p.evaluate('calibrationBootSlot',0)
  p.wait_for_function("freezeTest().phase==='pre'&&freezeTest().settled")
 assert p.evaluate('calibrationBoot()')['snap']['n']==25305
 p.evaluate('armFreezeTest',2.1)
 p.get_by_role('button',name='SNAP BALL',exact=True).tap()
 p.wait_for_function("freezeTest().ready&&freezeTest().phase==='live'",timeout=25000)
 p.locator('#vfield').scroll_into_view_if_needed()
 target=next(x for x in p.evaluate('freezeTest()')['targets'] if x['i']==3)
 p.touchscreen.tap(target['x'],target['y'])
 p.wait_for_function("freezeTest().phase==='choose'")
 frozen=p.evaluate('freezeTest()')
 assert frozen['pick']==3 and frozen['release']==2.1
 p.locator('#vactions [data-pass-style=lob]').tap()
 p.evaluate('releaseHeldClock()')
 p.wait_for_function("freezeTest().phase==='post'",timeout=40000)
 result=p.evaluate('freezeTest()')
 p.get_by_role('button',name='Compare every throw',exact=True).tap()
 region=p.get_by_role('region',name='Every throw at your release')
 assert region.locator('button[data-pass-type]').count()==15
 assert not errors,errors
 c.close()
 return {k:result[k] for k in ('scenario','seed','record','stats','rating')}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 for w in (320,390):
  a=play(b,w,Path(os.environ['PG_BASELINE']),True);z=play(b,w,ROOT,False)
  assert a==z,(a,z)
  print(json.dumps({'width':w,'old_warm_matches_new_cold':True,'result':z}),flush=True)
 b.close()
