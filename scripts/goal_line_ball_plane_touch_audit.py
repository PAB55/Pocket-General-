"""Diagnostic only. Existing Daily deck and real touch controls, fixed release.
Does not change production game or substitute a synthetic pass outcome."""
import os,sys,json
from datetime import datetime,timezone
from pathlib import Path
from playwright.sync_api import sync_playwright
import engine2_full_game_freeze_touch_audit as shared
ROOT=Path(__file__).resolve().parents[1]
shared.HOOK=shared.HOOK.replace('playbackStamp=performance.now()+10000;drawOriginal();','playbackStamp=performance.now()+120000;drawOriginal();queueMicrotask(()=>cancelAnimationFrame(raf));')
shared.HOOK+="""
let continuationReceipt=null;
const originalContinuation=applyContinuation;
applyContinuation=function(event,kind){
 if(kind==='run'&&event.result==='COMPLETE'){
  const ready=continuation?.event===event&&continuation.kind===kind?continuation.result:null,
    before=JSON.stringify(event),a=runAfterCatch({...event}),b=runAfterCatch({...event}),rawSame=JSON.stringify(a)===JSON.stringify(b),
    fields=r=>({goalLineBall:r?.goalLineBall??false,catchAt:r?.catchAt,end:r?.end,gain:r?.gain,catchGain:r?.catchGain,yac:r?.yac,deadReason:r?.deadReason,frames:r?.runFrames});
  const stale=runAfterCatch({...event,goalLineBall:true,catchPoint:{x:0,z:0}}),notMutated=before===JSON.stringify(event),receipt=originalContinuation(event,kind);
  continuationReceipt={workerReady:!!ready,workerSame:!!ready&&JSON.stringify(fields(ready))===JSON.stringify(fields(a)),fallbackRepeat:rawSame,inputNotMutatedBeforeWorkerCommit:notMutated,staleCleared:!stale.goalLineBall,flag:receipt.goalLineBall??false};
  return receipt;
 }
 return originalContinuation(event,kind);
};
window.goalDeck=(day,snap)=>{
 dailyChallengeDay=day;n=snap;prep();return {spot:s[3],id:scenarioInfo.id,route:s[0],limit};
};
window.goalPlaneOptions=()=>{
 let out=[];
 for(const at of [.65,1.05,1.65,2.25])if(at<limit)
 for(let i=0;i<5;i++)if(availableReceiver(i,at))
 for(const type of ['bullet','touch','lob']){
  const v=evaluate(i,type,at),e=resolvePassFlight({...v,captureCatchAttempt:true});if(e.result!=='COMPLETE'&&e.result!=='INTERCEPTION')continue;
  const r=e.result==='COMPLETE'?runAfterCatch({...e}):runInterception({...e}),f=r.runFrames[0],actor=e.result==='COMPLETE'?f.rx[i]:f.cv.concat(f.ru)[e.pickDef];
  if((e.catchPoint.z>=goal())!==(actor.z>=goal()))out.push({at,i,type,result:e.result,goal:goal(),actor,point:e.catchPoint,reason:r.deadReason,gain:r.gain,catchGain:r.catchGain});
 }
 return out;
};
window.goalPlaneReceipt=()=>{
 const e=record,f=e.runFrames[0],actor=e.result==='COMPLETE'?f.rx[e.i]:f.cv.concat(f.ru)[e.pickDef];
 let drawAnchor=null;if(e.goalLineBall){
  const sample=sampleRunner(e,e.end),u=cl((e.end-e.catchAt)/.12,0,1),blend=u*u*(3-2*u),height=Math.max(0,visibleBall(e,e.catchAt-e.release).height),origin=e.runFrames[0].rx[e.i];
  const world=P(sample.x+(e.catchPoint.x-origin.x)*(1-blend),sample.z+(e.catchPoint.z-origin.z)*(1-blend)),projection=project(world),expected={x:projection.x+4*projection.k*blend,y:projection.y-((helmet?28:5.1)*height*(1-blend)+4*blend)*projection.k};
  const original=drawFootball;let drawn=null;try{drawFootball=(x,y)=>{drawn={x,y};};drawCarriedFootball(e,e.end,sample);}finally{drawFootball=original;}
  drawAnchor={world,expected,drawn,error:dist(P(expected.x,expected.y),P(drawn.x,drawn.y))};
 }
 return {mesh:lastLive3DMesh,continuationReceipt,drawAnchor,spot:s[3],goal:goal(),id:scenarioInfo.id,actor,point:e.catchPoint,result:e.result,reason:e.deadReason,gain:e.gain,catchGain:e.catchGain,yac:e.yac,release:e.release,catchAt:e.catchAt,end:e.end,epa:e.epa?.value,goalLineBall:e.goalLineBall??false,finalActor:e.runFrames.at(-1).rx[e.i]};
};
"""
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 for w in (320,390):
  q='' if w==320 else '?engine2=1&engine2surface=shared&engine2mesh=resident&engine2asset=skinnedteam'
  c,p,errors=shared.create(b,w,q)
  p.locator('#navdaily').tap()
  day=16;snap=0;serial=int(datetime(2026,12,day,tzinfo=timezone.utc).timestamp()//86400)
  f=p.evaluate('args=>goalDeck(...args)',[serial,snap])
  p.wait_for_function("freezeTest().phase==='pre'&&freezeTest().settled")
  options=p.evaluate('goalPlaneOptions()')
  opt=next(r for r in options if r['at']==1.05 and r['i']==3 and r['type']=='lob')
  print(json.dumps({'position':f,'opt':opt,'day':day,'snap':snap,'width':w}),flush=True)
  p.evaluate('armFreezeTest',opt['at']);p.get_by_role('button',name='SNAP BALL',exact=True).tap()
  p.wait_for_function("freezeTest().ready&&freezeTest().phase==='live'",timeout=30000)
  p.locator(f'#vtargets button[data-receiver="{opt["i"]}"]').tap()
  p.wait_for_function("freezeTest().phase==='choose'");held=p.evaluate('freezeTest()')
  assert held['t']==held['release']==opt['at']
  p.locator('#vactions [data-pass-style='+opt['type']+']').tap();p.evaluate('releaseHeldClock()')
  p.wait_for_function("freezeTest().phase==='post'",timeout=45000)
  e=p.evaluate('goalPlaneReceipt()');
  if w==390:assert e['mesh']=='GPU-resident skinned team',e
  print(json.dumps({'width':w,'receipt':e,'renderer':p.evaluate('freezeTest()')['active']}),flush=True)
  assert e['result']=='COMPLETE' and e['reason']=='TOUCHDOWN' and e['point']['z']<e['goal']<=e['actor']['z'],e
  if os.getenv('GOAL_LINE_SHADOW','1')=='1':
   assert e['continuationReceipt']=={'workerReady':True,'workerSame':True,'fallbackRepeat':True,'inputNotMutatedBeforeWorkerCommit':True,'staleCleared':True,'flag':True},e
   assert e['goalLineBall'] and e['end']>e['catchAt'] and e['catchGain']==9 and e['yac']==1 and e['drawAnchor']['world']['z']>=e['goal'] and e['drawAnchor']['error']<1e-8,e
  else:assert e['end']==e['catchAt'],e
  p.get_by_role('button',name='Compare every throw',exact=True).tap()
  assert p.get_by_role('region',name='Every throw at your release').locator('button[data-pass-type]').count()==15
  assert not errors,errors
  c.close()
 b.close()
