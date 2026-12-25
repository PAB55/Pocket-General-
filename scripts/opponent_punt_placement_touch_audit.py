"""Actual browser opponent drive terminal field position. User punts via touch; no fake gameplay outcome."""
import json,mimetypes,os
from pathlib import Path
from datetime import datetime,timezone
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1];base='https://pab55.github.io/Pocket-General-/'
raw=(root/'index.html').read_text();i=raw.rindex('})();')
html=raw[:i]+"""
window.opponentPuntSetup=async physical=>{
 await loadCalibration();await requestRosters();persist('pg-physics-opponent-v1',{enabled:physical});
 const club=ensureRoster(makeCamp('dynasty',1,[],'BUF'));campaigns.dynasty=club;beginCampaign('dynasty');club.coachRole='both';
};
window.opponentPuntFind=async physical=>{
 const run=async(input)=>{const worker=new Worker('./engine/simulation-worker.js?v='+SIMULATION_WORKER_VERSION);try{return await new Promise((resolve,reject)=>{const t=setTimeout(()=>reject(Error('worker timeout')),20000);worker.onmessage=e=>{clearTimeout(t);e.data?.ok?resolve(e.data.result):reject(Error(e.data?.error))};worker.onerror=e=>{clearTimeout(t);reject(e)};worker.postMessage({id:1,input,job:{kind:'opponent-drive'}});});}finally{worker.terminate();}};
 for(let idx=0;idx<30;idx++){
  const spot=35;camp.quarter=1;camp.seconds=240;camp.points=14;camp.defPoints=17;camp.next={spot,down:4,need:8,n:idx};camp.pending=false;restoreCampaign();settlePreShift();preShift=null;
  const event={i:-1,result:'PUNT',gain:0,end:4,punt:samplePuntPlacement(s[3],noise(7722)),deadReason:'PUNT · POSSESSION CHANGE'},state={spot,down:4,need:8},seed=campaignSnapSeed(),copy=JSON.parse(JSON.stringify(camp));let p=null,input=null;
  if(physical){const sentinel={};event.opponentResolver=(c,spot,key,available)=>{input=opponentPhysicsInput(c,spot,key,available,true);throw sentinel};try{transitionGame(copy,event,state,true,seed);}catch(err){if(err!==sentinel)throw err;}if(!input)continue;
   input.recordInterceptionCredit=true;input.recordTackleCredit=true;input.recordRushingCredit=true;input.recordPassingCredit=true;p=await run(input);
   if(!validOpponentPhysics(p,input))throw Error('worker receipt failed');
   if(p.kind==='punt'&&(validOpponentPhysics({...p,punt:null},input)||validOpponentPhysics({...p,nextSpot:p.nextSpot===99?98:p.nextSpot+1},input)||validOpponentPhysics({...p,punt:{...p.punt,net:p.punt.net+1}},input)))throw Error('invalid receipt accepted');
  }else{
   event.opponentResolver=(c,spot,key,available)=>p=opponentPossession(c,spot,key,available);
   transitionGame(copy,event,state,true,seed);
  }
  if(p?.kind==='punt'&&p.punt&&p.nextSpot===p.punt.receivingSpot){
   if(!validPuntPlacement(p.punt,p.end))throw Error('invalid punt');
   // Reinitialize the test's live user state without changing mode. Preview operates only on a copy.
   return {n:idx,expected:p.punt,stats:structuredClone(sessionStats),seed,start:s[3],inputVersion:input?.opponentPuntModel??null};
  }
 }
 throw Error('No naturally terminating opponent punt found');
};
window.opponentPuntState=()=>({phase,stats:structuredClone(sessionStats),next:camp.next,record:record&&{result:record.result,punt:record.punt,epa:record.epa,clock:record.clockDetail},gameBoard});
"""+raw[i:]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--disable-gpu','--no-sandbox'])
 for w,physical in [(320,False),(390,False),(390,True)]:
  c=b.new_context(viewport={'width':w,'height':844 if w==390 else 658},is_mobile=True,has_touch=True,service_workers='block')
  def route(q):
   if not q.request.url.startswith(base):return q.abort()
   f=urlsplit(q.request.url[len(base):]).path or 'index.html'
   try:q.fulfill(status=200,body=html if f=='index.html' else (root/f).read_bytes(),content_type=mimetypes.guess_type(f)[0] or 'application/octet-stream')
   except OSError:q.abort()
  c.route('**/*',route);p=c.new_page();err=[];p.on('pageerror',lambda e:err.append(str(e)));p.clock.set_fixed_time(datetime(2026,12,25,18,tzinfo=timezone.utc))
  p.goto(base,wait_until='domcontentloaded');p.evaluate('opponentPuntSetup',physical);pre=p.evaluate('opponentPuntFind',physical)
  p.get_by_role('button',name='PUNT',exact=True).tap();p.wait_for_function("opponentPuntState().phase==='post'&&!!opponentPuntState().record?.clock",timeout=30000)
  x=p.evaluate('opponentPuntState()');r=x['record'];d=r['clock'];assert r['result']=='PUNT' and d['opponentSource']==('physics' if physical else 'statistical'),d
  assert d['possession']=='punt' and d['opponentPunt']==pre['expected'] and d['nextSpot']==pre['expected']['receivingSpot'] and x['next']['spot']==d['nextSpot'],(pre,x)
  assert x['stats']['attempts']==pre['stats']['attempts'] and x['stats']['kicks']==pre['stats']['kicks']+1
  assert r['epa']['next']['p']==r['punt']['receivingSpot'] and r['epa']['next']['sign']==-1
  quick=p.locator('#vquickreview').inner_text()
  assert 'Opponent punt · modeled '+str(pre['expected']['net'])+' net yd' in quick and 'NFLverse placement sample, not a tracked kick.' in quick,quick
  p.get_by_role('button',name='NEXT DRIVE',exact=True).tap();p.wait_for_function("opponentPuntState().phase==='pre'",timeout=15000)
  final=p.evaluate('opponentPuntState()');assert final['next']['spot']==d['nextSpot'] and not err,err
  print(json.dumps({'width':w,'physical':physical,'mode':'dynasty','seed':pre['seed'],'receipt':pre['expected'],'userEPA':r['epa']['value'],'nextSpot':d['nextSpot'],'actualTouch':True,'errors':err}),flush=True)
  c.close()
 b.close()
