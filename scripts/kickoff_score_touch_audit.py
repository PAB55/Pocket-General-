"""Real mobile touches in modern campaigns (fixture game situations, unmodified resolvers)."""
import json,mimetypes,os
from pathlib import Path
from datetime import datetime,timezone
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1];base='https://pab55.github.io/Pocket-General-/'
raw=(root/'index.html').read_text();i=raw.rindex('})();')
hook="""
startReferenceRequest=()=>{cancelReferenceRequest();};
let at=null,auditReady=false,startSpot=null,workerSpot=null;
const originalDraw=draw;
draw=function(){const out=originalDraw();if(at!==null&&!auditReady&&phase==='live'&&!physicsPending&&t>=at){auditReady=true;t=at;playbackStamp=performance.now()+100000;originalDraw();queueMicrotask(()=>cancelAnimationFrame(raf));}return out;};
const oldPossession=opponentPossession,oldInput=opponentPhysicsInput;
opponentPossession=function(c,spot,...args){startSpot=spot;return oldPossession(c,spot,...args);};
opponentPhysicsInput=function(c,spot,...args){workerSpot=spot;return oldInput(c,spot,...args);};
window.arm=val=>{at=val;auditReady=false;};window.releaseClock=()=>{playbackStamp=performance.now();};
window.kickSetup=async({kind,physical,team})=>{
 await loadCalibration();await requestRosters();persist('pg-physics-opponent-v1',{enabled:physical});const club=ensureRoster(makeCamp(kind,1,[],team));campaigns[kind]=club;beginCampaign(kind);club.coachRole='both';restoreCampaign();settlePreShift();preShift=null;
 if(club.sourceSeason!=='2026')throw Error('Expected current source season');
};
window.kickSet=(spot,n,down=4,quarter=1,seconds=240)=>{
 camp.quarter=quarter;camp.seconds=seconds;camp.points=14;camp.defPoints=17;camp.next={spot,down,need:Math.min(8,100-spot),n};camp.pending=false;
 restoreCampaign();settlePreShift();preShift=null;startSpot=workerSpot=null;
 return {seed:campaignSnapSeed(),stats:structuredClone(sessionStats),state:decisionState(),good:noise(7721)<cl(.96-Math.max(0,goal()+17-35)*.016,.12,.96)};
};
window.findFG=async physical=>{
 const run=async(input)=>{const worker=new Worker('./engine/simulation-worker.js?v='+SIMULATION_WORKER_VERSION);try{return await new Promise((resolve,reject)=>{const t=setTimeout(()=>reject(Error('worker timeout')),20000);worker.onmessage=e=>{clearTimeout(t);e.data?.ok?resolve(e.data.result):reject(Error(e.data?.error))};worker.onerror=e=>{clearTimeout(t);reject(e)};worker.postMessage({id:1,input,job:{kind:'opponent-drive'}});});}finally{worker.terminate();}};
 for(let idx=0;idx<60;idx++){
  const pre=kickSet(90,idx,4,1,240);if(!pre.good)continue;
  const event={i:-1,result:'FIELD GOAL',gain:0,end:4,good:true,deadReason:'FIELD GOAL GOOD'},state=decisionState(),seed=campaignSnapSeed(),copy=JSON.parse(JSON.stringify(camp));
  const desired=scoreKickoffPlacement(camp,event,state,seed);if(!desired||desired.receivingSpot===25)continue;
  let p=null,input=null;
  if(physical){const sentinel={};event.opponentResolver=(c,spot,key,available)=>{input=oldInput(c,spot,key,available,true);throw sentinel};try{transitionGame(copy,event,state,true,seed);}catch(err){if(err!==sentinel)throw err;}if(!input)continue;
    Object.assign(input,{recordInterceptionCredit:true,recordTackleCredit:true,recordRushingCredit:true,recordPassingCredit:true});p=await run(input);
    if(!validOpponentPhysics(p,input)||input.spot!==desired.receivingSpot)throw Error('worker receipt/spot invalid');
    if(p.kickoff&&(validOpponentPhysics({...p,kickoff:null},input)||validOpponentPhysics({...p,nextSpot:p.nextSpot===99?98:p.nextSpot+1},input)))throw Error('corrupt receipt accepted');
  }else{event.opponentResolver=(c,spot,key,available)=>p=oldPossession(c,spot,key,available);transitionGame(copy,event,state,true,seed);}
  if(p?.kickoff&&p.nextSpot!==25){startSpot=workerSpot=null;return {pre,desired,opponent:p.kickoff};}
 }
 throw Error('No natural scoring opponent found');
};
window.findTD=()=>{
 for(let idx=0;idx<30;idx++){
  const pre=kickSet(95,idx,1,1,240);
  for(const release of [1.05,1.65,2.25])if(release<limit)for(let i=0;i<5;i++)if(availableReceiver(i,release))for(const type of ['bullet','touch','lob']){
   const f=resolvePassFlight({...evaluate(i,type,release),captureCatchAttempt:true});if(f.result!=='COMPLETE')continue;
   const e=runAfterCatch({...f});
   if(e.deadReason==='TOUCHDOWN'&&e.gain>=5){const desired=scoreKickoffPlacement(camp,e,decisionState(),campaignSnapSeed());if(desired?.receivingSpot!==25)return {pre,desired,i,type,release};}
  }
 }
 throw Error('No natural TD found');
};
window.kickSetPick=()=>{camp.quarter=1;camp.seconds=900;camp.points=0;camp.defPoints=0;camp.next={spot:2,down:1,need:10,n:22};camp.pending=false;restoreCampaign();settlePreShift();preShift=null;startSpot=workerSpot=null;return decisionState();};
window.kickAudit=()=>({phase,ready:auditReady,t,release,pick,settled:!preShift,record:record&&{result:record.result,reason:record.deadReason,good:record.good,returnTD:!!record.returnTD,gain:record.gain,score:record.score,end:record.end,release:record.release,epa:record.epa,clock:record.clockDetail},stats:structuredClone(sessionStats),next:camp?.next,points:camp?.points,defPoints:camp?.defPoints,startSpot,workerSpot,sourceSeason:camp?.sourceSeason,setup:s[3]});
"""
html=raw[:i]+hook+raw[i:]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
 for w,kind,physical,case,team in [(320,'season',False,'fg','BUF'),(390,'dynasty',True,'fg','BUF'),(320,'season',False,'td','BUF'),(390,'dynasty',True,'td','BUF'),(320,'dynasty',False,'pick-six','MIA'),(390,'dynasty',True,'pick-six','MIA')]:
  if os.environ.get('PG_KICK_CASE') and os.environ['PG_KICK_CASE']!=case:continue
  c=b.new_context(viewport={'width':w,'height':844 if w==390 else 658},is_mobile=True,has_touch=True,service_workers='block')
  def route(q):
   if not q.request.url.startswith(base):return q.abort()
   f=urlsplit(q.request.url[len(base):]).path or 'index.html'
   try:q.fulfill(status=200,body=html if f=='index.html' else (root/f).read_bytes(),content_type=mimetypes.guess_type(f)[0] or 'application/octet-stream')
   except OSError:q.abort()
  c.route('**/*',route);p=c.new_page();err=[];p.on('pageerror',lambda e:err.append(str(e)));p.clock.set_fixed_time(datetime(2026,12,24,20,tzinfo=timezone.utc))
  p.goto(base,wait_until='domcontentloaded');p.evaluate('kickSetup',{'kind':kind,'physical':physical,'team':team})
  btn=lambda n:p.get_by_role('button',name=n,exact=True)
  if case=='fg':
   pre=p.evaluate('findFG',physical);btn('FIELD GOAL').tap()
  else:
   if case=='td':pre=p.evaluate('findTD()')
   else:
    p.evaluate('kickSetPick()');btn('CALL PASS').tap();btn('RB SCREEN').tap();p.wait_for_function("kickAudit().settled")
    pre={'i':4,'release':1.25,'type':'lob'}
   p.wait_for_function("kickAudit().settled");p.evaluate('arm',pre['release']);btn('SNAP BALL').tap()
   p.wait_for_function("kickAudit().ready&&kickAudit().phase==='live'",timeout=30000);p.locator(f'#vtargets [data-receiver="{pre["i"]}"]').tap()
   p.wait_for_function("kickAudit().phase==='choose'");assert p.evaluate('kickAudit().release')==pre['release']
   p.locator('#vactions [data-pass-style='+pre['type']+']').tap();p.evaluate('releaseClock()')
  p.wait_for_function("kickAudit().phase==='post'&&!!kickAudit().record?.clock",timeout=45000)
  x=p.evaluate('kickAudit()');r=x['record'];d=r['clock'];ep=r['epa'];print(json.dumps({'width':w,'case':case,'physical':physical,'pre':pre,'record':r,'startSpot':x['startSpot'],'workerSpot':x['workerSpot'],'next':x['next'],'errors':err}),flush=True)
  assert r['result']==('FIELD GOAL' if case=='fg' else 'COMPLETE' if case=='td' else 'INTERCEPTION'),r
  assert r.get('good') if case=='fg' else r['reason']==('TOUCHDOWN' if case=='td' else 'PICK SIX'),r
  assert ep['kickoff']['receivingSpot']==d['scoreKickoff']['receivingSpot']==ep['next']['p']
  assert abs(ep['value']-(ep['after']-ep['before']))<1e-10
  if case=='pick-six':
   assert r['returnTD'] and d['opponentSnaps']==0 and x['next']['spot']==ep['next']['p'] and ep['next']['sign']==1
  else:
   assert ep['next']['sign']==-1 and x['startSpot' if not physical else 'workerSpot']==ep['next']['p']==pre['desired']['receivingSpot']
   assert d['opponentSource']==('physics' if physical else 'statistical')
   if physical:assert d['opponentPlayLog'][0]['spot']==ep['next']['p']
  if case=='fg':assert d['opponentKickoff']==pre['opponent'] and x['next']['spot']==d['opponentKickoff']['receivingSpot']
  assert 'Modeled normal kickoff' in p.locator('#vquickreview').inner_text() and 'Clean 2026 NFLverse placement sample' in p.locator('#vquickreview').inner_text()
  if case!='fg':
   btn('Compare every throw').tap();assert p.get_by_role('region',name='Every throw at your release').locator('button[data-pass-type]').count()==15;btn('BACK TO GRADE').tap()
  assert not err,err
  btn('NEXT DRIVE').tap();p.wait_for_function("kickAudit().phase==='pre'",timeout=15000);after=p.evaluate('kickAudit()');assert after['setup']==x['next']['spot']
  print('ACTUAL TOUCH VERIFIED',w,kind,case,physical,flush=True);c.close()
 b.close()
