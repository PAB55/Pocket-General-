"""Real touchscreen step-up followed by default receiver freeze (both GPU paths)."""
import os,json
from playwright.sync_api import sync_playwright
import automatic_frame_pacing_touch_audit as shared
shared.HOOK += """
window.stepUpState=()=>({phase,extended,side,ex,smooth:scenarioInfo?.smoothStepUp===true,
 evidence:throwEvidence?.input?.scenarioInfo?.smoothStepUp===true,
 pose:[visualQB(ex),visualQB(ex+.10),visualQB(ex+.50)],worker:window.PGPerf?.snapshot()?.workerUses,cap:mobileDensityCap});
window.fullDeck=()=>{$('vliveui').value='full';$('vliveui').dispatchEvent(new Event('change'));};
window.resetAuditReady=at=>{auditArm=at;auditReady=false;};
"""
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 result={};workerUses=[]
 for width in (320,390):
  for three in (False,True):
   query='?engine2=1&engine2surface=shared&engine2mesh=packed' if three else ''
   c,p,err=shared.create(b,width,query)
   btn=lambda name:p.get_by_role('button',name=name,exact=True)
   p.evaluate('fullDeck()')
   p.evaluate('armFreezeTest',.55);btn('SNAP BALL').tap()
   p.wait_for_function("freezeTest().ready&&freezeTest().phase==='live'",timeout=25000)
   # Actual pointer input at the pinned .55 visible frame.
   p.locator('#vactions [data-qb-move="0"]').tap()
   p.wait_for_function("stepUpState().extended&&stepUpState().side===0",timeout=15000)
   p.evaluate('resetAuditReady',1.05)
   p.wait_for_function("freezeTest().ready&&freezeTest().phase==='live'",timeout=20000)
   state=p.evaluate('stepUpState()')
   assert state['smooth'] and state['ex']==.55  ,state
   workerUses.append(state['worker'])
   p.locator('#vfield').scroll_into_view_if_needed()
   actual=p.evaluate('freezeTest()');target=[k for k in actual['targets'] if 0<k['y']<actual['screen']['h']][0]
   p.touchscreen.tap(target['x'],target['y'])
   p.wait_for_function("freezeTest().phase==='choose'")
   frozen=p.evaluate('freezeTest()')
   p.wait_for_timeout(1100)
   assert p.evaluate('freezeTest().t')==frozen['release']==1.05
   p.locator('#vactions [data-pass-style=touch]').tap();p.evaluate('releaseHeldClock()')
   p.wait_for_function("freezeTest().phase==='post'",timeout=40000)
   after=p.evaluate('freezeTest()')
   assert after['active']==['gpu-engine2-preview' if three else 'gpu-field']
   assert p.evaluate('stepUpState().evidence') and not err,err
   btn('Compare every throw').tap()
   assert p.get_by_role('region',name='Every throw at your release').locator('button[data-pass-type]').count()==15
   assert p.evaluate('freezeTest().record')==after['record']
   result[(width,three)]=[after['record'],after['stats'],state['pose']]
   print(json.dumps({'width':width,'three':three,'outcome':after['record'],'pose':state['pose'],'worker':state['worker']}),flush=True)
   c.close()
  assert result[(width,False)]==result[(width,True)],result
 assert any(n>0 for n in workerUses),workerUses
 b.close()
