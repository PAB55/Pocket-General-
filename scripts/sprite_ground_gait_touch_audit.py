"""Compare standard field renderer with the exact previous release and real touch."""
import os,json
from pathlib import Path
from playwright.sync_api import sync_playwright
import engine2_full_game_freeze_touch_audit as shared
ROOT=Path(__file__).resolve().parents[1]
BASE=Path(os.environ['BASELINE_ROOT']);OUT=Path(os.environ['AUDIT_DIR'])
shared.HOOK=shared.HOOK.replace('playbackStamp=performance.now()+10000;drawOriginal();','playbackStamp=performance.now()+120000;drawOriginal();queueMicrotask(()=>cancelAnimationFrame(raf));')
shared.HOOK+="""
window.spriteAuditSlot=slot=>{n=slot;prep();};
"""
def arm(b,w,on,slot):
 c,p,errors=shared.create(b,w,'',ROOT if on else BASE)
 btn=lambda name:p.get_by_role('button',name=name,exact=True)
 if on:p.evaluate("""()=>{const old=window.PGTacticalLocomotion.spriteGroundStep;window.spriteGaitSamples=0;window.PGTacticalLocomotion.spriteGroundStep=(...args)=>{spriteGaitSamples++;return old(...args);}}""")
 if slot:p.evaluate('spriteAuditSlot',slot)
 p.wait_for_function("freezeTest().phase==='pre'&&freezeTest().settled")
 p.evaluate('PGPerf.reset()');p.evaluate('armFreezeTest',1.05);btn('SNAP BALL').tap()
 p.wait_for_function("freezeTest().ready&&freezeTest().phase==='live'",timeout=25000)
 p.locator('#vfield').scroll_into_view_if_needed();state=p.evaluate('freezeTest()')
 p.locator('.broadcast').screenshot(path=str(OUT/f'{w}-{slot}-{on}-live.png'))
 targets=[v for v in state['targets'] if 0<v['y']<state['screen']['h']]
 target=targets[0];p.touchscreen.tap(target['x'],target['y']);p.wait_for_function("freezeTest().phase==='choose'")
 p.wait_for_timeout(1100);held=p.evaluate('freezeTest()');assert held['t']==held['release']==1.05
 kind='lob' if slot==0 else 'bullet'
 p.locator('#vactions [data-pass-style='+kind+']').tap();p.evaluate('releaseHeldClock()')
 p.wait_for_function("freezeTest().phase==='post'",timeout=45000)
 result=p.evaluate('freezeTest()');assert result['active']==['gpu-field'],result
 btn('Compare every throw').tap();assert p.get_by_role('region',name='Every throw at your release').locator('button[data-pass-type]').count()==15
 assert p.evaluate('freezeTest()')['record']==result['record'] and not errors,errors
 count=p.evaluate('window.spriteGaitSamples||0');assert (count>0)==on,count
 perf=p.evaluate('PGPerf.snapshot()');print(json.dumps({'width':w,'on':on,'slot':slot,'samples':count,'stats':perf,'record':result['record'],'session':result['stats'],'rating':result['rating']}),flush=True)
 c.close();return {k:result[k] for k in ('record','stats','rating','scenario','seed')}
if __name__=='__main__':
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  for w,slot in [(320,0),(390,1)]:
   if w==320:old=arm(b,w,False,slot);new=arm(b,w,True,slot)
   else:new=arm(b,w,True,slot);old=arm(b,w,False,slot)
   assert old==new,(old,new)
   print('MATCHED',w,slot,flush=True)
  b.close()
