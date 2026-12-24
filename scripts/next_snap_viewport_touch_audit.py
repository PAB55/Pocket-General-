"""Actual touch Next Snap after Film Room; no live automatic scroll.
The harness holds a reproducible release anchor, then real canvas/receiver
touch path, and verifies recorded Film Room and session stats.
"""
import os,json
from pathlib import Path
from playwright.sync_api import sync_playwright
import engine2_full_game_freeze_touch_audit as shared
ROOT=Path(__file__).resolve().parents[1]
shared.HOOK=shared.HOOK.replace('playbackStamp=performance.now()+10000;drawOriginal();','playbackStamp=performance.now()+60000;drawOriginal();queueMicrotask(()=>cancelAnimationFrame(raf));')
def measure(p):
 return p.evaluate("""()=>{let rect=id=>{let x=document.querySelector(id),r=x?.getBoundingClientRect();return r?{top:r.top,bottom:r.bottom,height:r.height}:null};return {phase:document.querySelector('#pg5').dataset.phase,scrollY,viewport:window.visualViewport?.height||innerHeight,offset:window.visualViewport?.offsetTop||0,field:rect('#vfield'),broadcast:rect('.broadcast'),actions:rect('#vactions'),targets:rect('#vtargets')};}""")
def arm(b,root,w,three):
 q='?engine2=1&engine2surface=shared&engine2mesh=packed' if three else ''
 c,p,err=shared.create(b,w,q,root)
 btn=lambda n:p.get_by_role('button',name=n,exact=True)
 rows=[]
 for j,trajectory in enumerate(['lob','bullet'] if root==ROOT else ['lob']):
  p.wait_for_function("freezeTest().phase==='pre'&&freezeTest().settled")
  if j==0:
   btn('SNAP BALL').scroll_into_view_if_needed()
  if j==1 and root!=ROOT:
   # Baseline requires manual scrolling if it left the field clipped. Preserve
   # the observed pre-snap receipt first; scroll before the live clock starts.
   p.locator('.broadcast').scroll_into_view_if_needed()
  prior=measure(p)
  p.evaluate('armFreezeTest',1.05);btn('SNAP BALL').tap()
  p.wait_for_function("freezeTest().ready&&freezeTest().phase==='live'",timeout=30000)
  live=measure(p);actual=p.evaluate('freezeTest()')
  if j==1 and root==ROOT:
   assert live['field']['top']>=live['offset']-2 and live['field']['bottom']<=live['offset']+live['viewport']+2,(prior,live)
   # This is the key mobile experience: tap the field directly on the next
   # snap, with no scrolling while the clock runs.
   target=next(x for x in actual['targets'] if x['i']==0)
   assert 0<target['y']<actual['screen']['h'],target
   p.touchscreen.tap(target['x'],target['y'])
  else:
   p.locator('#vtargets button[data-receiver="0"]').tap()
  p.wait_for_function("freezeTest().phase==='choose'",timeout=20000)
  p.wait_for_timeout(1100);held=p.evaluate('freezeTest()');assert held['release']==held['t']==1.05,held
  p.locator('#vactions [data-pass-style='+trajectory+']').tap();p.evaluate('releaseHeldClock()')
  p.wait_for_function("freezeTest().phase==='post'",timeout=45000)
  v=p.evaluate('freezeTest()');assert v['record']['i']==0 and v['record']['type']==trajectory
  assert v['active']==['gpu-engine2-preview' if three else 'gpu-field']
  btn('Compare every throw').tap();assert p.get_by_role('region',name='Every throw at your release').locator('button[data-pass-type]').count()==15
  assert p.evaluate('freezeTest()')['record']==v['record']
  btn('BACK TO GRADE').tap()
  rows.append({'record':v['record'],'stats':v['stats']})
  if j==0:
   btn('NEXT SNAP').scroll_into_view_if_needed();before=measure(p);btn('NEXT SNAP').tap()
   p.wait_for_function("freezeTest().phase==='pre'");after=measure(p)
   if root==ROOT:
    assert after['broadcast']['top']>=after['offset']-2,after
    assert after['field']['top']>=after['offset']-2 and after['field']['bottom']<=after['offset']+after['viewport']+2,after
    assert after['actions']['bottom']<=after['offset']+after['viewport']+2,after
   print(json.dumps({'width':w,'3d':three,'candidate':root==ROOT,'before':before,'after':after}),flush=True)
 assert not err,err
 c.close()
 return rows
if __name__=='__main__':
 import sys
 baseline=Path(sys.argv[1])
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  for w,three in [(320,False),(390,False),(390,True)]:
   if w not in map(int,os.getenv('PG_WIDTHS','320,390').split(',')):continue
   old=arm(b,baseline,w,three);new=arm(b,ROOT,w,three)
   assert old[0]==new[0],(old,new); assert new[1]['record']['result']=='COMPLETE' and new[1]['record']['gain']==3 and new[1]['record']['score']==193,new[1]; print('MATCHED',w,three,'first snap exact; next visible, actual canvas second snap and Film Room verified',flush=True)
  b.close()
