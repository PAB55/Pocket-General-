"""Actual daily red-zone fixture, real touchscreen X bullet, same trajectory and EPA.
The current UTC daily fixture was observed directly on the published V77
preview as a +7 touchdown with -2 YAC. The clock is held only for accuracy.
"""
import os,json,sys
from datetime import datetime,timezone
from pathlib import Path
from playwright.sync_api import sync_playwright
import engine2_full_game_freeze_touch_audit as shared
ROOT=Path(__file__).resolve().parents[1]
shared.datetime=lambda *args,**kwargs:datetime(2026,12,24,2,39,tzinfo=timezone.utc)
shared.HOOK=shared.HOOK.replace('playbackStamp=performance.now()+10000;drawOriginal();','playbackStamp=performance.now()+120000;drawOriginal();queueMicrotask(()=>cancelAnimationFrame(raf));')
shared.HOOK+="""
window.redzoneReceipt=()=>{const e=record;return {spot:s[3],goal:goal(),catchGain:e.catchGain,yac:e.yac,gain:e.gain,result:e.result,reason:e.deadReason,epa:e.epa?.value,score:e.score,depth:e.runFrames?.[0]?.rx?.[e.i]?.z,catchAt:e.catchAt,end:e.end,stats:structuredClone(sessionStats)};};
window.redzoneOptions=valid=>{
 const out=[];
 for(const i of valid)if(availableReceiver(i,t))for(const type of ['bullet','touch','lob']){
  const v=evaluate(i,type,t),e=resolvePassFlight({...v,captureCatchAttempt:true});
  if(e.result!=='COMPLETE')continue;
  const r=runAfterCatch({...e});if(r.deadReason==='TOUCHDOWN'&&r.runFrames[0].rx[i].z>=goal())out.push({i,type,depth:r.runFrames[0].rx[i].z});
 }
 return out.sort((a,b)=>b.depth-a.depth);
};
"""
def arm(b,root,w,team):
 q='?engine2=1&engine2surface=shared&engine2mesh=resident&engine2asset=skinnedteam' if team else ''
 c,p,errors=shared.create(b,w,q,root)
 btn=lambda n:p.get_by_role('button',name=n,exact=True)
 p.wait_for_function("freezeTest().phase==='pre'&&freezeTest().settled")
 p.evaluate('armFreezeTest',1.10);btn('SNAP BALL').tap()
 p.wait_for_function("freezeTest().ready&&freezeTest().phase==='live'")
 opt=p.evaluate('redzoneOptions',list(range(5)))[0]
 p.locator(f'#vtargets button[data-receiver="{opt["i"]}"]').tap();p.wait_for_function("freezeTest().phase==='choose'")
 p.wait_for_timeout(1100);held=p.evaluate('freezeTest()');assert held['t']==held['release']==1.1,held
 p.locator('#vactions [data-pass-style='+opt['type']+']').tap();p.evaluate('releaseHeldClock()')
 p.wait_for_function("freezeTest().phase==='post'",timeout=45000)
 v=p.evaluate('freezeTest()');r=p.evaluate('redzoneReceipt()')
 assert r['result']=='COMPLETE' and r['reason']=='TOUCHDOWN' and r['depth']>r['goal']+.5,r
 assert v['active']==['gpu-engine2-preview' if team else 'gpu-field'],v
 btn('Compare every throw').tap();assert p.get_by_role('region',name='Every throw at your release').locator('button[data-pass-type]').count()==15
 assert p.evaluate('redzoneReceipt()')==r and not errors,errors
 print(json.dumps({'width':w,'team':team,'candidate':root==ROOT,'opt':opt,'receipt':r,'record':v['record']}),flush=True)
 c.close();return r,v['record']
if __name__=='__main__':
 baseline=Path(sys.argv[1])
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  for w,team in [(320,False),(390,True)]:
   old,orec=arm(b,baseline,w,team);new,nrec=arm(b,ROOT,w,team)
   assert orec==nrec
   for k in old:
    if k not in ('catchGain','yac','stats'):assert old[k]==new[k],k
   assert old['yac']<0 and new['yac']==0 and new['catchGain']==new['gain'],(old,new)
   os_,ns=old['stats'],new['stats']
   assert {k:v for k,v in os_.items() if k not in ('catchYards','yacSum')}=={k:v for k,v in ns.items() if k not in ('catchYards','yacSum')},(os_,ns)
   assert ns['catchYards']==new['gain'] and ns['yacSum']==0
   print('MATCHED',w,team,'same actual touchdown, grade/EPA/Film Room; YAC credit now zero',flush=True)
  b.close()
