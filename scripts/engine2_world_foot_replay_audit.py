"""Actual 390px 3D play; inspect causal foot contacts at play/film and reverse scrubs."""
import os,json
from pathlib import Path
from playwright.sync_api import sync_playwright
import engine2_modern_art_touch_audit as s
ROOT=Path(__file__).resolve().parents[1]
OUT=Path(os.environ['AUDIT_DIR']);OUT.mkdir(parents=True,exist_ok=True)
s.HOOK+='''
window.auditWorldFeet=at=>{
 const e=['film','post','done'].includes(phase)?record:flight;
 return tacticalTrackAt(at,e,true).map(m=>m.footLock);
};
'''
def run(b):
 c,p,errors=s.create(b,390,'?engine2=1&engine2surface=shared&engine2mesh=resident&engine2asset=skinnedteam',ROOT)
 btn=lambda n:p.get_by_role('button',name=n,exact=True)
 p.wait_for_function("residentStats().team&&residentStats().stats.skinActors===22")
 p.evaluate('armFreezeTest',1.05);btn('SNAP BALL').tap()
 p.wait_for_function("freezeTest().ready&&freezeTest().phase==='live'")
 live=p.evaluate('auditWorldFeet(1.05)');assert len(live)==22 and all(len(a['feet'])==2 for a in live),live
 p.locator('#vfield').scroll_into_view_if_needed();state=p.evaluate('freezeTest()');planned=p.evaluate('auditCompletedChoice()');target=next(x for x in state['targets'] if x['i']==planned['i'])
 p.touchscreen.tap(target['x'],target['y']);p.wait_for_function("freezeTest().phase==='choose'")
 p.locator('#vactions [data-pass-style='+planned['type']+']').tap();p.evaluate('releaseHeldClock()')
 p.wait_for_function("freezeTest().phase==='post'",timeout=40000)
 result=p.evaluate('freezeTest()');assert result['record']['release']==1.05 and result['record']['result']=='COMPLETE',result
 btn('Compare every throw').tap();assert p.get_by_role('region',name='Every throw at your release').locator('button[data-pass-type]').count()==15
 # Use actual film scrub UI; check deterministic sample cache forward, reverse,
 # and compare root-locked presentation at the exact release before/after.
 times=[.3,.55,.8,1.05,1.31,1.67,2.12,2.5]
 actual={}
 for t in times+list(reversed(times)):
  seek=round(t/result['record']['end']*1000)
  p.locator('#vscrub').evaluate("(el,v)=>{el.value=String(v);el.dispatchEvent(new Event('input'))}",seek)
  f=p.evaluate('auditWorldFeet',t);assert all(len(a['feet'])==2 for a in f)
  if t in actual:assert actual[t]==f,(t,actual[t],f)
  else:
   actual[t]=f;p.locator('.broadcast').screenshot(path=str(OUT/f'replay-{t}.png'))
 assert p.evaluate('freezeTest().record')==result['record']
 # at release, any difference is reported, not silently accepted
 preDiff=max(abs(a-b) for A,B in zip(live,actual[1.05]) for f,g in zip(A['feet'],B['feet']) for a,b in [(f['x'],g['x']),(f['z'],g['z']),(f['y'],g['y'])])
 assert preDiff<1e-4,preDiff
 assert not errors,errors
 (OUT/'replay-world-feet.json').write_text(json.dumps(actual,indent=2));print('ACTUAL WORLD FOOT LOCK',len(live),'players, forward/reverse film samples exactly deterministic, release position difference',preDiff,'exact event',result['record'],flush=True)
 c.close()
if __name__=='__main__':
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']);run(b);b.close()
