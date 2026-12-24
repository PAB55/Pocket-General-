"""Real touch to a reproducible complete pass; inspect recorded arrival momentum.
The clock is held only at receiver selection. Compare same model choice, no
artificial velocity injection; actual worker, Film Room and stats paths used.
"""
import os,json
from pathlib import Path
from playwright.sync_api import sync_playwright
import engine2_full_game_freeze_touch_audit as shared
ROOT=Path(__file__).resolve().parents[1]
shared.HOOK=shared.HOOK.replace("playbackStamp=performance.now()+10000;drawOriginal();","playbackStamp=performance.now()+60000;drawOriginal();queueMicrotask(()=>cancelAnimationFrame(raf));")
shared.HOOK+="""
window.auditDailySlot=slot=>{n=slot;prep();};
window.pickComplete=valid=>{
 for(const i of valid)if(availableReceiver(i,t))for(const type of ['bullet','touch','lob']){
  const v=evaluate(i,type,t),o=resolvePassFlight({...v,captureCatchAttempt:true});
  if(o.result==='COMPLETE')return {i,type};
 }
 return null;
};
window.yacReceipt=()=>{
 const e=record,at=e.catchAt;if(!e.runFrames||e.runFrames.length<2||e.result!=='COMPLETE')return null;
 const h=1/60,last=Math.max(e.release,at-h),span=at-last,i=e.i,prior=flightSample(e,last).rx[i],now=flightSample(e,at).rx[i],a=e.runFrames[0].rx[i],b=e.runFrames[1].rx[i];
 const v=[(now.x-prior.x)/span,(now.z-prior.z)/span],w=[(b.x-a.x)/h,(b.z-a.z)/h];
 return {jump:Math.hypot(v[0]-w[0],v[1]-w[1]),before:v,after:w,origin:a,flag:scenarioInfo?.yacMomentum!==false,catchGain:e.catchGain,catchAt:at,yac:e.yac,gain:e.gain,evidence:throwEvidence?.input?.scenarioInfo?.yacMomentum!==false,worker:window.PGPerf?.snapshot()?.workerUses};
};
"""
def arm(b,w,three,flag,slot):
 query='?v=local'+('&engine2=1&engine2surface=shared&engine2mesh=packed' if three else '')+('&yacmomentum=0' if not flag else '')
 c,p,errors=shared.create(b,w,query,ROOT)
 btn=lambda name:p.get_by_role('button',name=name,exact=True)
 rows=[]
 if slot:p.evaluate("auditDailySlot",slot)
 for j in [slot]:
  p.wait_for_function("freezeTest().phase==='pre'&&freezeTest().settled")
  p.evaluate('armFreezeTest',1.05);btn('SNAP BALL').tap()
  p.wait_for_function("freezeTest().ready&&freezeTest().phase==='live'",timeout=25000)
  p.locator('#vfield').scroll_into_view_if_needed();state=p.evaluate('freezeTest()')
  visible=[x for x in state['targets'] if 0<x['y']<state['screen']['h']]
  opt={'i':0,'type':['lob','bullet'][j]}
  p.locator('#vtargets button[data-receiver="0"]').tap();p.wait_for_function("freezeTest().phase==='choose'")
  p.wait_for_timeout(1100);held=p.evaluate('freezeTest()');assert held['t']==held['release']==1.05,held
  p.locator('#vactions [data-pass-style='+opt['type']+']').tap();p.evaluate('releaseHeldClock()')
  p.wait_for_function("freezeTest().phase==='post'",timeout=45000)
  result=p.evaluate('freezeTest()');receipt=p.evaluate('yacReceipt()');assert receipt and receipt['flag']==flag and receipt['evidence']==flag,receipt
  assert result['active']==['gpu-engine2-preview' if three else 'gpu-field'],result
  btn('Compare every throw').tap();assert p.get_by_role('region',name='Every throw at your release').locator('button[data-pass-type]').count()==15
  assert p.evaluate('freezeTest()')['record']==result['record'] and p.evaluate('yacReceipt()')==receipt
  btn('BACK TO GRADE').tap()
  rows.append({'record':result['record'],'receipt':receipt,'stats':result['stats'],'scenario':result['scenario']})
  print(json.dumps({'width':w,'three':three,'flag':flag,'snap':j,**rows[-1]}),flush=True)

 assert not errors,errors;c.close();return rows
if __name__=='__main__':
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  for w,three in [(320,False),(390,True)]:
   if w not in map(int,os.getenv("PG_WIDTHS","320,390").split(",")):continue
   for slot in map(int,os.getenv("PG_SLOTS","0,1").split(",")):
    old=arm(b,w,three,False,slot);new=arm(b,w,three,True,slot)
    for x,y in zip(old,new):
     assert {k:x['record'][k] for k in ('result','i','type','score','release','at')}=={k:y['record'][k] for k in ('result','i','type','score','release','at')},(x,y)
     assert x['receipt']['origin']==y['receipt']['origin'] and x['receipt']['catchGain']==y['receipt']['catchGain']
     assert y['receipt']['jump']<=.217, y
    print('MATCHED',w,three,slot,'exact choices, catch, decision grade, Film Room; velocity continuity bounded',flush=True)
  b.close()
