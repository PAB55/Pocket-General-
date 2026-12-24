"""Real touch at a fixed release fixture, actual catch/return playback.
One isolated fresh daily slot per arm removes cross-snap test clock/scroll
interference. Actual pass controls/recorded stats/Film Room are unchanged.
No physical iPhone FPS claim.
"""
import os,json,sys
from pathlib import Path
from playwright.sync_api import sync_playwright
import engine2_full_game_freeze_touch_audit as shared
ROOT=Path(__file__).resolve().parents[1]
shared.HOOK=shared.HOOK.replace('playbackStamp=performance.now()+10000;drawOriginal();','playbackStamp=performance.now()+60000;drawOriginal();queueMicrotask(()=>cancelAnimationFrame(raf));')
shared.HOOK+="""
let transitionFrames=[];
const actual=draw;
draw=function(){const result=actual();if(['flight','yac'].includes(phase))transitionFrames.push({phase,t,wall:performance.now(),stamp:playbackStamp});return result;};
window.transitionRows=()=>transitionFrames;
window.auditDailySlot=slot=>{n=slot;prep();};
"""
def arm(b,root,w,three,slot,trajectory,want):
 q='?engine2=1&engine2surface=shared&engine2mesh=packed' if three else ''
 c,p,err=shared.create(b,w,q,root)
 btn=lambda name:p.get_by_role('button',name=name,exact=True)
 if slot:p.evaluate('auditDailySlot',slot)
 p.wait_for_function("freezeTest().phase==='pre'&&freezeTest().settled")
 p.evaluate('armFreezeTest',1.05);btn('SNAP BALL').tap()
 p.wait_for_function("freezeTest().ready&&freezeTest().phase==='live'",timeout=30000)
 p.locator('#vtargets button[data-receiver="0"]').tap()
 p.wait_for_function("freezeTest().phase==='choose'")
 p.wait_for_timeout(1100);held=p.evaluate('freezeTest()');assert held['release']==held['t']==1.05,held
 p.locator('#vactions [data-pass-style='+trajectory+']').tap();p.evaluate('releaseHeldClock()')
 p.wait_for_function("freezeTest().phase==='post'",timeout=45000)
 v=p.evaluate('freezeTest()');assert v['record']['i']==0 and v['record']['type']==trajectory and v['record']['result']==want,v
 f=p.evaluate('transitionRows()');y=[x for x in f if x['phase']=='yac']
 assert len(y)>=2,(v,y)
 clock={'first':y[:3],'duplicated':abs(y[1]['t']-y[0]['t'])<1e-9}
 btn('Compare every throw').tap();assert p.get_by_role('region',name='Every throw at your release').locator('button[data-pass-type]').count()==15
 assert p.evaluate('freezeTest()')['record']==v['record'] and not err,err
 result={'record':v['record'],'stats':v['stats'],'rating':v['rating'],'scenario':v['scenario'],'clock':clock,'backend':v['active']}
 print(json.dumps({'width':w,'three':three,'slot':slot,'candidate':root==ROOT,**result}),flush=True)
 c.close();return result
if __name__=='__main__':
 baseline=Path(sys.argv[1]);out=Path(os.environ.get('AUDIT_DIR','/tmp'))
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  for w,three,slot,trajectory,want in [(320,False,0,'lob','COMPLETE'),(390,False,2,'bullet','INTERCEPTION'),(390,True,0,'lob','COMPLETE'),(390,True,2,'bullet','INTERCEPTION')]:
   old=arm(b,baseline,w,three,slot,trajectory,want);new=arm(b,ROOT,w,three,slot,trajectory,want)
   assert {k:v for k,v in old.items() if k!='clock'}=={k:v for k,v in new.items() if k!='clock'},(old,new)
   assert old['clock']['duplicated'] is True and new['clock']['duplicated'] is False,(old,new)
   (out/f'isolated-{w}-{three}-{slot}.json').write_text(json.dumps([old,new],indent=2))
   print('MATCHED',w,three,want,'all recorded results exact, redundant hold removed',flush=True)
  b.close()
