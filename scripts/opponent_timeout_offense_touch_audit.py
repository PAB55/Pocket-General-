"""Actual user touch punt; opponent uses its own regulation timeout to preserve a final snap.
Paired previous worker/statistical baseline and real candidate gameplay; no forced outcome."""
import json,mimetypes,os,sys
from pathlib import Path
from datetime import datetime,timezone
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1];prior=Path(sys.argv[1]);base='https://pab55.github.io/Pocket-General-/'
raw=(root/'index.html').read_text();i=raw.rindex('})();')
html=raw[:i]+"""
window.finalFourthSetup=async physical=>{
 await loadCalibration();await requestRosters();persist('pg-physics-opponent-v1',{enabled:physical});
 const club=ensureRoster(makeCamp('dynasty',1,[],'BUF'));campaigns.dynasty=club;beginCampaign('dynasty');club.coachRole='both';
};
window.finalFourthFind=async physical=>{
 const oldStat=(c,...args)=>opponentPossession({...c,opponentTimeouts:undefined},...args);
 const oldWorker=physical?new Worker('./engine/baseline-audit-worker.js'):null,worker=physical?new Worker('./engine/simulation-worker.js?v='+SIMULATION_WORKER_VERSION):null;
 const run=(w,input)=>new Promise((resolve,reject)=>{const t=setTimeout(()=>reject(Error('worker timeout')),20000);w.onmessage=e=>{clearTimeout(t);e.data?.ok?resolve(e.data.result):reject(Error(e.data?.error))};w.onerror=e=>{clearTimeout(t);reject(e)};w.postMessage({id:1,input,job:{kind:'opponent-drive'}});});
 try{
  for(let idx=0;idx<300;idx++){
   const spot=[5,25,45,65][idx%4],secs=4+[17,20,25,30,35][Math.floor(idx/4)%5];
   camp.quarter=4;camp.seconds=secs;camp.points=21;camp.defPoints=17;camp.opponentTimeouts=3;camp.next={spot,down:4,need:Math.min(8,100-spot),n:idx};camp.pending=false;camp.regulation=true;restoreCampaign();settlePreShift();preShift=null;
   const event={i:-1,result:'PUNT',gain:0,end:4,punt:samplePuntPlacement(s[3],noise(7722)),deadReason:'PUNT · POSSESSION CHANGE'},state={spot,down:4,need:Math.min(8,100-spot)},seed=campaignSnapSeed(),copy=JSON.parse(JSON.stringify(camp));let a=null,p=null,input=null;
   if(physical){
    const sentinel={};event.opponentResolver=(c,spot,key,available)=>{input=opponentPhysicsInput(c,spot,key,available,true);throw sentinel;};try{transitionGame(copy,event,state,true,seed);}catch(err){if(err!==sentinel)throw err;}if(!input)continue;
    input.recordInterceptionCredit=true;input.recordTackleCredit=true;input.recordRushingCredit=true;input.recordPassingCredit=true;
    a=await run(oldWorker,input);
    if(a.kind!=='period expired'||a.duration!==input.available)continue;
    p=await run(worker,input);if(!validOpponentPhysics(p,input))throw Error('worker receipt failed');
   }else{
    event.opponentResolver=(c,spot,key,available)=>{a=oldStat(c,spot,key,available);return p=opponentPossession(c,spot,key,available);};
    transitionGame(copy,event,state,true,seed);
   }
   if(!a||!p||p.snaps<=a.snaps||a.kind!=='period expired'||!p.opponentTimeoutReceipt?.events?.length)continue;
   if(physical){
    if(JSON.stringify(p.playLog.slice(0,a.playLog.length))!==JSON.stringify(a.playLog))throw Error('Not the same play prefix');
   }
   const expectedCamp=JSON.parse(JSON.stringify(camp)),expectedEvent={...event,opponentResolver:()=>p};
   const next=transitionGame(expectedCamp,expectedEvent,state,true,seed);
   // On a copy only, apply the actual candidate receipt. Actual game will resolve independently through usual worker / statistical path.
   return {n:idx,seed,spot,secs,old:{kind:a.kind,points:a.points,snaps:a.snaps,duration:a.duration},expected:{timeoutReceipt:p.opponentTimeoutReceipt,kind:p.kind,points:p.points,snaps:p.snaps,duration:p.duration,plays:p.playLog??[],score:expectedCamp.points,opponentScore:expectedCamp.defPoints,pending:expectedCamp.pending,quarter:expectedCamp.quarter,seconds:expectedCamp.seconds,opponentTimeouts:expectedCamp.opponentTimeouts,next,clock:expectedEvent.clockDetail},userPunt:event.punt};
  }
  throw Error('No actual opponent timeout found');
 }finally{oldWorker?.terminate();worker?.terminate();}
};
window.finalFourthState=()=>camp?({phase,stats:structuredClone(sessionStats),next:camp.next,record:record&&{result:record.result,punt:record.punt,epa:record.epa,clock:record.clockDetail},quarter:camp.quarter,seconds:camp.seconds,score:camp.points,opponentScore:camp.defPoints,pending:camp.pending,opponentTimeouts:camp.opponentTimeouts,timeouts:camp.timeouts}):null;
"""+raw[i:]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--disable-gpu','--no-sandbox'])
 for w,physical in [(320,False),(390,False),(390,True)]:
  c=b.new_context(viewport={'width':w,'height':844 if w==390 else 658},is_mobile=True,has_touch=True,service_workers='block')
  def route(q):
   if not q.request.url.startswith(base):return q.abort()
   f=urlsplit(q.request.url[len(base):]).path or 'index.html'
   try:
    body=html if f=='index.html' else (prior/'engine/simulation-worker.js').read_bytes() if f=='engine/baseline-audit-worker.js' else (root/f).read_bytes()
    q.fulfill(status=200,body=body,content_type=mimetypes.guess_type(f)[0] or 'application/octet-stream')
   except OSError:q.abort()
  c.route('**/*',route);p=c.new_page();err=[];p.on('pageerror',lambda e:err.append(str(e)));p.clock.set_fixed_time(datetime(2026,12,25,18,tzinfo=timezone.utc))
  p.goto(base,wait_until='domcontentloaded');p.evaluate('finalFourthSetup',physical);pre=p.evaluate('finalFourthFind',physical)
  p.get_by_role('button',name='PUNT',exact=True).tap();p.wait_for_function("finalFourthState().phase==='post'&&!!finalFourthState().record?.clock",timeout=30000)
  x=p.evaluate('finalFourthState()');r=x['record'];d=r['clock'];e=pre['expected'];assert r['result']=='PUNT' and d['opponentSource']==('physics' if physical else 'statistical'),d
  assert d['opponentSnaps']==e['snaps']>pre['old']['snaps'] and d['possession']==e['clock']['possession'] and d['opponent']==e['clock']['opponent'],(pre,x)
  assert d['opponentTimeoutsUsed']==len(e['timeoutReceipt']['events']) and d['opponentTimeoutRole']=='offense' and d['opponentTimeoutEvents']==e['timeoutReceipt']['events'] and x['opponentTimeouts']==e['timeoutReceipt']['remaining']==e['opponentTimeouts'] and x['timeouts']==3
  assert x['score']==e['score'] and x['opponentScore']==e['opponentScore'] and x['quarter']==e['quarter'] and x['seconds']==e['seconds'] and x['pending']==e['pending'],(pre,x)
  if physical:
   keys=['spot','down','need','scheme','call','concept','result','gain','end','deadReason']
   assert [{k:v.get(k) for k in keys} for v in d['opponentPlayLog']]==[{k:v.get(k) for k in keys} for v in e['plays']]
  assert x['stats']['attempts']==0 and x['stats']['kicks']==1 and not err,err
  p.reload(wait_until='domcontentloaded');p.locator('#navseason').tap();dlg=p.get_by_role('dialog');dlg.get_by_role('button',name='OPEN DYNASTY HUB').tap();dlg.get_by_role('button',name='RESUME DYNASTY',exact=True).tap();p.wait_for_function("finalFourthState()!=null",timeout=15000)
  reload=p.evaluate('finalFourthState()');assert reload['opponentTimeouts']==x['opponentTimeouts'] and reload['timeouts']==x['timeouts'] and reload['seconds']==x['seconds'] and not err,reload
  print(json.dumps({'width':w,'physical':physical,'seed':pre['seed'],'userSpot':pre['spot'],'clockBeforeUser':pre['secs'],'old':pre['old'],'new':{k:e[k] for k in ['kind','points','snaps','duration','score','opponentScore','quarter','seconds']},'timeoutReceipt':e['timeoutReceipt'],'actualTouch':True,'reload':True,'errors':err}),flush=True)
  c.close()
 b.close()
