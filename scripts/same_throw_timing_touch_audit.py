"""Real touchscreen passes, compare identical physics and existing grades; sample same-throw windows."""
import os,json
from pathlib import Path
from playwright.sync_api import sync_playwright
import engine2_modern_art_touch_audit as m
ROOT=Path(__file__).resolve().parents[1];BASE=Path(os.environ['BASELINE_ROOT']);OUT=Path(os.environ['AUDIT_DIR']);OUT.mkdir(parents=True,exist_ok=True)
m.HOOK+='''
window.timingAudit=()=>{const e=record;return {phase,t,result:e&&{i:e.i,type:e.type,release:e.release,end:e.end,result:e.result,gain:e.gain,score:e.score,epa:e.epa,deadReason:e.deadReason,prob:e.prob,risk:e.risk,decisionValue:e.decisionValue},stats:structuredClone(sessionStats),rating:gameRating(sessionStats),timing:e?.timingComparison??null,reference:e?.benchmark&&{best:e.benchmark.best,byReceiver:e.benchmark.byReceiver,byType:e.benchmark.byType??null}};}
'''
def run(b,w,three,repo,early):
 q='?drive3d=1&drivepacing=fixed&engine2camera=classic&'+('engine2surface=shared&engine2mesh=resident&engine2asset=skinnedteam' if three else 'engine2surface=regular')
 c,p,errors=m.create(b,w,q,repo);btn=lambda name:p.get_by_role('button',name=name,exact=True)
 if three:p.wait_for_function("residentStats().team&&residentStats().stats.skinActors===22")
 btn('CALL PASS').tap();btn('STICK').tap();btn('SNAP BALL').wait_for();p.evaluate('armFreezeTest',early);btn('SNAP BALL').tap();p.wait_for_function("freezeTest().ready&&freezeTest().phase==='live'")
 p.locator('#vfield').scroll_into_view_if_needed();state=p.evaluate('freezeTest()');target=next(x for x in state['targets'] if 0<x['y']<state['screen']['h'])
 p.touchscreen.tap(target['x'],target['y']);p.wait_for_function("freezeTest().phase==='choose'");p.locator('#vactions [data-pass-style=bullet]').tap();p.evaluate('releaseHeldClock()')
 p.wait_for_function("freezeTest().phase==='post'",timeout=40000);r=p.evaluate('timingAudit()')
 if r['timing']:
  panel=p.locator('#vcoach').get_by_text('THROW WINDOW',exact=False).first
  assert panel.count()==1
  t=r['timing'];assert t['i']==r['result']['i'] and t['type']==r['result']['type'] and t['current']['release']==r['result']['release']
  assert t['alternate']['decisionValue']>t['current']['decisionValue']+.15
  p.locator('#vcoach').screenshot(path=str(OUT/f'{w}-{early}-compare.png'))
 btn('Compare every throw').tap();assert p.get_by_role('region',name='Every throw at your release').locator('button[data-pass-type]').count()==15
 assert p.evaluate('timingAudit()')['result']==r['result'];assert not errors,errors;c.close();return r
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
 n=0;visible=0
 for w,three in [(320,False),(390,True)]:
  for early in [.55,1.05]:
   a=run(b,w,three,BASE,early);c=run(b,w,three,ROOT,early)
   for key in ('result','stats','rating'):assert a[key]==c[key],key
   assert a['reference']['best']==c['reference']['best'] and a['reference']['byReceiver']==c['reference']['byReceiver'],(w,early)
   assert c['reference']['byType'];n+=1;visible+=bool(c['timing'])
   print(json.dumps({'width':w,'three':three,'release':early,'timing':c['timing'],'result':c['result'],'exact':True}),flush=True)
 assert visible>0,'No real timing review shown; inspect eligible fixtures before shipping'
 b.close()
 print('MATCHED',n,'actual timing pairs, displayed',visible,flush=True)
