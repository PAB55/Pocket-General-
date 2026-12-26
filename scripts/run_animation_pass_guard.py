"""Actual freeze/pass/15-throw Film guard for narrow run animation patch."""
import os,sys,json
from pathlib import Path
from playwright.sync_api import sync_playwright
import engine2_modern_art_touch_audit as s
ROOT=Path(__file__).resolve().parents[1];BASE=Path(sys.argv[1]);OUT=Path(os.environ['AUDIT_DIR']);OUT.mkdir(parents=True,exist_ok=True)
def run(b,root,w,three):
 q='?drive3d=1&drivepacing=fixed&engine2camera=classic&'+('engine2surface=shared&engine2mesh=resident&engine2asset=skinnedteam' if three else 'engine2surface=regular')
 c,p,errors=s.create(b,w,q,root);btn=lambda name:p.get_by_role('button',name=name,exact=True)
 if three:p.wait_for_function("residentStats().team&&residentStats().stats.skinActors===22")
 btn('CALL PASS').tap();btn('STICK').tap();btn('SNAP BALL').wait_for();p.evaluate('armFreezeTest',1.05);btn('SNAP BALL').tap();p.wait_for_function("freezeTest().ready&&freezeTest().phase==='live'")
 p.locator('#vfield').scroll_into_view_if_needed();state=p.evaluate('freezeTest()');target=next(x for x in state['targets'] if 0<x['y']<state['screen']['h']);p.touchscreen.tap(target['x'],target['y']);p.wait_for_function("freezeTest().phase==='choose'");f=p.evaluate('freezeTest()');assert f['release']==1.05 and f['options']==['bullet','touch','lob'];p.wait_for_timeout(400);assert p.evaluate('freezeTest().t')==f['t'];p.locator('#vactions [data-pass-style=touch]').tap();p.evaluate('releaseHeldClock()');p.wait_for_function("freezeTest().phase==='post'",timeout=40000)
 r=p.evaluate('freezeTest()');assert r['record']['release']==1.05 and r['record']['i']==target['i'] and r['record']['type']=='touch';btn('Compare every throw').tap();assert p.get_by_role('region',name='Every throw at your release').locator('button[data-pass-type]').count()==15;assert p.evaluate('freezeTest().record')==r['record'];btn('BACK TO GRADE').tap();assert not errors,errors;c.close();return {k:r[k] for k in ('scenario','seed','record','stats','rating')}
if __name__=='__main__':
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
  for w,three in [(320,False),(390,True)]:
   result={}
   for label in ('base','candidate') if w==320 else ('candidate','base'):result[label]=run(b,BASE if label=='base' else ROOT,w,three)
   assert result['base']==result['candidate'],result;(OUT/f'pass-guard-{w}.json').write_text(json.dumps(result,indent=2));print('MATCHED',w,three,'actual freeze touch and Film 15 exact',result['candidate']['record'],flush=True)
  b.close()
