"""Matched actual touch catches and preserved full-team possession motion."""
import os,json
from pathlib import Path
from playwright.sync_api import sync_playwright
import engine2_full_game_freeze_touch_audit as shared
ROOT=Path(__file__).resolve().parents[1]
shared.HOOK=shared.HOOK.replace("playbackStamp=performance.now()+10000;drawOriginal();","playbackStamp=performance.now()+120000;drawOriginal();queueMicrotask(()=>cancelAnimationFrame(raf));")
shared.HOOK+="""
window.auditDailySlot=slot=>{n=slot;prep();};
window.findRunCatch=()=>{
 for(let i=0;i<5;i++)if(availableReceiver(i,t))for(const type of ['bullet','touch','lob']){
   const v=evaluate(i,type,t),o=resolvePassFlight({...v,captureCatchAttempt:true});
   if(o.result==='COMPLETE'&&runAfterCatch({...o}).runFrames.length>1)return {i,type};
 }
 return null;
};
window.yacTeamReceipt=()=>{
 const e=record,at=e.catchAt;if(e.result!=='COMPLETE'||!e.runFrames||e.runFrames.length<2)return null;
 const h=1/60,last=Math.max(e.release,at-h),span=at-last,prev=flightSample(e,last),now=flightSample(e,at),a=e.runFrames[0],b=e.runFrames[1],jumps={};
 for(const key of ['rx','ol','cv','ru']){
  jumps[key]=[];
  for(let j=0;j<now[key].length;j++){if(key==='rx'&&j===e.i)continue;
   const p=prev[key][j],q=now[key][j],x=a[key][j],y=b[key][j];
   if(Math.abs(q.x)>25.5||q.z>goal()+7.8||q.z<-s[3]-9.8)continue;
   jumps[key].push(Math.hypot((y.x-x.x)/h-(q.x-p.x)/span,(y.z-x.z)/h-(q.z-p.z)/span));
  }
 }
 return {jumps,origin:a,flag:scenarioInfo?.yacTeamMomentum!==false,evidence:throwEvidence?.input?.scenarioInfo?.yacTeamMomentum!==false,catchGain:e.catchGain,catchAt:at,yac:e.yac,gain:e.gain,epa:e.epa?.value};
};
"""
def arm(b,w,three,on,slot,opt=None):
 q='?v=local'+('&engine2=1&engine2surface=shared&engine2mesh=resident&engine2asset=skinnedteam' if three else '')+('&yacteammomentum=0' if not on else '')
 c,p,errors=shared.create(b,w,q,ROOT)
 btn=lambda name:p.get_by_role('button',name=name,exact=True)
 if slot:p.evaluate('auditDailySlot',slot)
 p.wait_for_function("freezeTest().phase==='pre'&&freezeTest().settled")
 p.evaluate('armFreezeTest',1.05);btn('SNAP BALL').tap()
 p.wait_for_function("freezeTest().ready&&freezeTest().phase==='live'",timeout=25000)
 if opt is None:opt=p.evaluate('findRunCatch()')
 assert opt,opt
 p.locator('#vtargets button[data-receiver="'+str(opt['i'])+'"]').tap();p.wait_for_function("freezeTest().phase==='choose'")
 p.wait_for_timeout(1100);held=p.evaluate('freezeTest()');assert held['t']==held['release']==1.05,held
 p.locator('#vactions [data-pass-style='+opt['type']+']').tap();p.evaluate('releaseHeldClock()')
 p.wait_for_function("freezeTest().phase==='post'",timeout=45000)
 v=p.evaluate('freezeTest()');r=p.evaluate('yacTeamReceipt()');assert r and r['flag']==on and r['evidence']==on,r
 assert v['active']==['gpu-engine2-preview' if three else 'gpu-field'],v
 btn('Compare every throw').tap();assert p.get_by_role('region',name='Every throw at your release').locator('button[data-pass-type]').count()==15
 assert p.evaluate('yacTeamReceipt()')==r and not errors,errors
 if on:
  for key,jumps in r['jumps'].items():
   assert max(jumps,default=0)<= (.334 if key in ['cv','ru'] else .217),(key,jumps)
 print(json.dumps({'width':w,'three':three,'on':on,'slot':slot,'opt':opt,'receipt':r,'record':v['record']}),flush=True)
 c.close();return opt,r,v['record']
if __name__=='__main__':
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  for w,three,slot in [(320,False,0),(390,True,1)]:
   opt,a,x=arm(b,w,three,False,slot);_,r,y=arm(b,w,three,True,slot,opt)
   for key in ['result','i','type','release','at','score']:assert x[key]==y[key],(key,x,y)
   assert a['origin']==r['origin'] and a['catchGain']==r['catchGain'] and a['catchAt']==r['catchAt']
   print('MATCHED',w,three,slot,'same real catch, grade, arrival and complete Film Room; bounded team motion',flush=True)
  b.close()
