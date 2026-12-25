"""Real touchscreen pass then actual Film Room slider taps; trace rendered ball calls."""
import os,sys,json
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(sys.argv[1]);sys.path.insert(0,str(root/'scripts'))
import engine2_full_game_freeze_touch_audit as shared
shared.HOOK+="""
let ballCalls=[];
const drawFrameOriginal=drawFrame;
drawFrame=function(...args){ballCalls=[];return drawFrameOriginal(...args)};
const oldCircle=circle;
circle=function(...a){if(a[3]==='#a96338'&&a[4]==='#ffe5b3')ballCalls.push({kind:'held',x:a[0],y:a[1],r:a[2]});return oldCircle(...a);};
const oldFootball=drawFootball;
drawFootball=function(...a){ballCalls.push({kind:'football',x:a[0],y:a[1],r:a[2]});return oldFootball(...a);};
window.auditDailySlot=slot=>{n=slot;prep();};
window.ballAudit=()=>{let q=project(visualQB(t));return {phase,stage:teachStage,t,release:record?.release??null,catchAt:record?.catchAt??null,recordEnd:record?.end??null,snapAt:record?.snapExchange?.at??null,ballCalls:[...ballCalls],anchor:{x:q.x+4,y:q.y-5},backend:performanceBackend(),alt:!!filmAlt};};
"""
def audit(b,w,three,root,slot,style):
 q='?engine2=1&engine2surface=shared&engine2mesh=resident&engine2asset=skinnedteam' if three else ''
 c,p,e=shared.create(b,w,q,root)
 btn=lambda n:p.get_by_role('button', name=n, exact=True)
 if slot: p.evaluate('slot=>{window.auditDailySlot(slot)}',slot);p.wait_for_function("freezeTest().phase==='pre'&&freezeTest().settled")
 p.evaluate('armFreezeTest',1.05);btn('SNAP BALL').tap();p.wait_for_function("freezeTest().ready&&freezeTest().phase==='live'")
 p.locator('#vtargets button[data-receiver="0"]').tap();p.wait_for_function("freezeTest().phase==='choose'")
 live=p.evaluate('ballAudit()');p.locator('#vactions [data-pass-style='+style+']').tap();p.evaluate('releaseHeldClock()')
 p.wait_for_function("freezeTest().phase==='post'",timeout=45000)
 post=p.evaluate('freezeTest()');btn('Compare every throw').tap()
 p.wait_for_function("ballAudit().phase==='film'&&ballAudit().stage===-1")
 slider=p.locator('#vscrub');slider.scroll_into_view_if_needed()
 def at(frac):
  slider.scroll_into_view_if_needed();box=slider.bounding_box();p.touchscreen.tap(box['x']+8+(box['width']-16)*frac,box['y']+box['height']/2)
  p.wait_for_timeout(100);return p.evaluate('ballAudit()')
 before=at(.25*post['record']['release']/p.evaluate('ballAudit().recordEnd'))
 middle=at(.67*post['record']['release']/p.evaluate('ballAudit().recordEnd'))
 if os.getenv('PG_BALL_SCREENSHOTS'):
  path=Path(os.environ['PG_BALL_SCREENSHOTS']);path.mkdir(parents=True,exist_ok=True)
  p.locator('.arena').screenshot(path=str(path/f'{w}-{three}-{root.name}-middle.png'))
 after=at(.97)
 assert before['t']<before['release'] and middle['t']<middle['release']
 assert post['record']==p.evaluate('freezeTest()')['record'] and not e,e
 panel=p.get_by_role('region',name='Every throw at your release');assert panel.locator('button[data-pass-type]').count()==15
 panel.locator('button[data-pass-type]').last.tap();p.wait_for_function("ballAudit().alt===true");alt=p.evaluate('ballAudit()');assert not any(x['kind']=='held' for x in alt['ballCalls'])
 restored=at(.67*post['record']['release']/p.evaluate('ballAudit().recordEnd'));assert not restored['alt']
 assert post['record']==p.evaluate('freezeTest()')['record'] and not e
 if os.getenv('PG_BALL_EXPECT')=='candidate':
  for row in (before,middle,restored):
   assert row['ballCalls']==[{'kind':'held','x':row['anchor']['x'],'y':row['anchor']['y'],'r':2.4}],row
  assert len(after['ballCalls'])==1 and after['ballCalls'][0]['kind']=='football',after
 elif os.getenv('PG_BALL_EXPECT')=='baseline':
  assert not before['ballCalls'] and not middle['ballCalls'] and not restored['ballCalls']
 print(json.dumps({'width':w,'weighted3d':three,'slot':slot,'style':style,'live':live,'before':before,'middle':middle,'after':after,'alt':alt,'restored':restored,'record':post['record'],'stats':post['stats'],'rating':post['rating'],'errors':e}),flush=True)
 c.close()
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
 for w,three,slot,style in [(320,False,0,'touch'),(390,True,0,'touch'),(320,False,0,'lob'),(390,True,2,'bullet')]:audit(b,w,three,root,slot,style)
 b.close()
