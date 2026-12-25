"""Phone-sized Chromium real touch, actual game physics, actual Film Room.
A reproducible live decision anchor is held only to set up each gesture. The
clock is released for single-tap timeout and long hold (no fake gesture result).
Double tap is submitted through two CDP touch gestures at the same held anchor.
"""
from pathlib import Path
import json, os, inspect
from playwright.sync_api import sync_playwright
import engine2_full_game_freeze_touch_audit as shared
ROOT=Path(__file__).resolve().parents[1]
exec(inspect.getsource(shared.create).replace("844 if w==390 else 658","390 if w==844 else 375 if w==667 else 844 if w==390 else 658"),shared.__dict__)
shared.HOOK+='''
window.tapAudit=()=>({tap:tapHoldMode(),elite:eliteMode(),setting:$('vthrowtiming').value,quick:$('vquickthrow').hidden,
 pick,t,phase,secured:!snapExchange||t>=snapExchange.at,manual:!manualQBLocked(),pending:pendingSnapAction,
 limit,stats:structuredClone(sessionStats)});
'''
def coords(locator):
 box=locator.bounding_box()
 assert box,locator
 return (box['x']+box['width']/2,box['y']+box['height']/2)
def touch(cdp,kind,x=0,y=0):
 cdp.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':[{'x':x,'y':y}] if kind in ('touchStart','touchMove') else []})
def check_film(p,result):
 button=lambda name:p.get_by_role('button',name=name,exact=True)
 button('Compare every throw').tap()
 assert p.get_by_role('region',name='Every throw at your release').locator('button[data-pass-type]').count()==15
 assert p.evaluate('freezeTest().record')==result['record']
 button('BACK TO GRADE').tap()
def play(b,w,three=False):
 q='?engine2=1&engine2surface=shared&engine2mesh=resident&engine2asset=skinnedteam' if three else ''
 c,p,errors=shared.create(b,w,q,ROOT)
 button=lambda name:p.get_by_role('button',name=name,exact=True)
 assert p.evaluate('tapAudit()')['setting']=='freeze'
 p.locator('#vquickthrow [data-throw-mode=tap]').tap()
 assert p.evaluate('tapAudit()')['tap']
 assert p.locator('#vquickthrow [data-throw-mode=tap]').get_attribute('aria-pressed')=='true'
 p.reload(wait_until='domcontentloaded');p.wait_for_function("freezeTest().phase==='pre'&&freezeTest().settled")
 assert p.evaluate('tapAudit()')['setting']=='tap'
 p.locator('#vcam').tap();p.wait_for_function("document.querySelector('#pg5').dataset.camera==='helmet'")
 assert p.locator('#vfieldtools').evaluate("(el)=>el.parentElement.classList.contains('control-column')")
 for id in ['vcam','vquality','vsound']:
  box=p.locator('#'+id).bounding_box();assert box and box['x']>=0 and box['x']+box['width']<=w,(id,box)
 p.locator('#vcam').tap();p.wait_for_function("document.querySelector('#pg5').dataset.camera==='all22'")
 assert p.locator('#vfieldtools').evaluate("(el)=>el.parentElement.classList.contains('broadcast')")
 p.locator('#vcam').tap();p.wait_for_function("document.querySelector('#pg5').dataset.camera==='helmet'")
 cdp=c.new_cdp_session(p)
 rows=[]
 cases=['canvasTap','canvasHold','canvasDouble']
 for step,case in enumerate(cases):
  if step:
   button('NEXT SNAP').tap()
  p.wait_for_function("freezeTest().phase==='pre'&&freezeTest().settled")
  p.evaluate('armFreezeTest',1.05);button('SNAP BALL').tap()
  p.wait_for_function("freezeTest().ready&&freezeTest().phase==='live'",timeout=20000)
  state=p.evaluate('freezeTest()')
  f=state['field'];assert state['screen']['w']==w and f['y']>=-2 and f['y']+f['h']<=state['screen']['h']+2,state
  valid=[v for v in state['targets'] if 0<v['y']<state['screen']['h'] and p.evaluate('v=>document.elementFromPoint(v.x,v.y)?.id==="vfield"',v)]
  if not valid:
   p.get_by_role('button',name='Look left',exact=True).tap();p.wait_for_timeout(200);state=p.evaluate('freezeTest()');valid=[v for v in state['targets'] if p.evaluate('v=>document.elementFromPoint(v.x,v.y)?.id==="vfield"',v)]
  if not valid:
   p.get_by_role('button',name='Look right',exact=True).tap();p.wait_for_timeout(200);state=p.evaluate('freezeTest()');valid=[v for v in state['targets'] if p.evaluate('v=>document.elementFromPoint(v.x,v.y)?.id==="vfield"',v)]
  assert valid,state
  target=valid[0];i=target['i']
  assert state['timing']=='tap'
  actual=p.locator(f'#vtargets button[data-receiver="{i}"]')
  if case.startswith('button'):
   actual.scroll_into_view_if_needed();x,y=coords(actual)
  else:x,y=target['x'],target['y']
  if case=='cancelThenButtonTap':
   touch(cdp,'touchStart',x,y);touch(cdp,'touchMove',x+30,y+30);touch(cdp,'touchEnd')
   assert p.evaluate('tapAudit()')['pick']==-1
   actual.scroll_into_view_if_needed();x,y=coords(actual)
   p.touchscreen.tap(x,y);p.evaluate('releaseHeldClock()')
   want='lob'
  elif case.endswith('Hold'):
   touch(cdp,'touchStart',x,y);p.evaluate('releaseHeldClock()')
   p.wait_for_function("tapAudit().phase!=='live'",timeout=15000)
   touch(cdp,'touchEnd');want='bullet'
  elif case.endswith('Double'):
   p.touchscreen.tap(x,y);p.touchscreen.tap(x,y)
   p.evaluate('releaseHeldClock()');want='bullet'
  else:
   p.touchscreen.tap(x,y);assert p.evaluate('tapAudit()')['phase']=='live'
   p.evaluate('releaseHeldClock()');want='lob'
  p.wait_for_function("tapAudit().phase==='post'",timeout=35000)
  result=p.evaluate('freezeTest()')
  assert result['record']['type']==want and result['record']['i']==i,(result,target,case)
  assert result['stats']['attempts']==step+1,result
  assert isinstance(result['record']['epa'],(float,int)),result
  assert all('helmet' in backend for backend in result['active']) and result['active'],result
  check_film(p,result)
  rows.append({'width':w,'3d':three,'case':case,'record':result['record'],'attempts':result['stats']['attempts'],'rating':result['rating'],'active':result['active']})
  print(json.dumps(rows[-1]),flush=True)
 assert not errors,errors
 c.close();return rows

if __name__=='__main__':
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  for w in [844,667]:
   for three in [w==844]:
    play(b,w,three)
  b.close()
