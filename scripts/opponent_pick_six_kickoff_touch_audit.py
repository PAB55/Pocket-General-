"""Actual touch punt followed by a naturally resolved opposing drive pick-six restart."""
import json,mimetypes,os
from pathlib import Path
from datetime import datetime,timezone
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1];base='https://pab55.github.io/Pocket-General-/'
raw=(root/'index.html').read_text();i=raw.rindex('})();')
hook="""
window.pickRestartSetup=async()=>{
 await loadCalibration();await requestRosters();persist('pg-physics-opponent-v1',{enabled:true});const c=ensureRoster(makeCamp('dynasty',1,[],'BUF'));campaigns.dynasty=c;beginCampaign('dynasty');c.coachRole='both';
};
window.findPickRestart=async()=>{
 const worker=new Worker('./engine/simulation-worker.js?v='+SIMULATION_WORKER_VERSION);
 const run=input=>new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('worker timeout')),20000);worker.onmessage=e=>{clearTimeout(timer);e.data?.ok?resolve(e.data.result):reject(Error(e.data?.error));};worker.onerror=e=>{clearTimeout(timer);reject(e);};worker.postMessage({id:1,input,job:{kind:'opponent-drive'}});});
 let examined=0;
 try{for(let n=0;n<450;n++){
  const spot=[45,50,55,58,60][n%5];camp.quarter=1;camp.seconds=200;camp.points=14;camp.defPoints=17;camp.opponentTimeouts=3;camp.next={spot,down:4,need:8,n};camp.pending=false;restoreCampaign();settlePreShift();preShift=null;
  const punt=samplePuntPlacement(s[3],noise(7722));if(!punt||punt.receivingSpot>15)continue;
  const event={i:-1,result:'PUNT',gain:0,end:4,punt,deadReason:'PUNT · POSSESSION CHANGE'},state=decisionState(),seed=campaignSnapSeed(),copy=JSON.parse(JSON.stringify(camp)),sentinel={};let input=null;
  event.opponentResolver=(c,spot,key,available)=>{input=opponentPhysicsInput(c,spot,key,available,true);throw sentinel;};
  try{transitionGame(copy,event,state,true,seed);}catch(err){if(err!==sentinel)throw err;}
  if(!input)continue;Object.assign(input,{recordInterceptionCredit:true,recordTackleCredit:true,recordRushingCredit:true,recordPassingCredit:true});examined++;
  const p=await run(input);if(!validOpponentPhysics(p,input))throw Error('invalid worker receipt');
  if(p.kickoffRestarts?.length&&p.kickoffRestarts.some(r=>r.receivingSpot!==25)){
   if(validOpponentPhysics({...p,kickoffRestarts:undefined},input)||validOpponentPhysics({...p,playLog:p.playLog.map((play,i)=>i===p.kickoffRestarts[0].afterSnap?{...play,spot:play.spot===99?98:play.spot+1}:play)},input))throw Error('accepted invalid restart');
   return {examined,n,spot,seed,punt,restarts:p.kickoffRestarts,playLog:p.playLog,points:p.points,defensivePoints:p.defensivePoints,duration:p.duration,kind:p.kind,nextSpot:p.nextSpot};
  }
 }
 throw Error('No natural resumed pick-six across '+examined+' drives');
 }finally{worker.terminate();}
};
window.pickRestartState=()=>camp&&({phase,next:camp.next,points:camp.points,defPoints:camp.defPoints,record:record&&{result:record.result,punt:record.punt,epa:record.epa,clock:record.clockDetail}});
"""
html=raw[:i]+hook+raw[i:]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--disable-gpu','--no-sandbox'])
 for w in [390,320]:
  c=b.new_context(viewport={'width':w,'height':844 if w==390 else 658},is_mobile=True,has_touch=True,service_workers='block')
  def route(q):
   if not q.request.url.startswith(base):return q.abort()
   f=urlsplit(q.request.url[len(base):]).path or 'index.html'
   try:q.fulfill(body=html if f=='index.html' else (root/f).read_bytes(),content_type=mimetypes.guess_type(f)[0] or 'application/octet-stream')
   except OSError:q.abort()
  c.route('**/*',route);p=c.new_page();err=[];p.on('pageerror',lambda e:err.append(str(e)));p.clock.set_fixed_time(datetime(2026,12,25,18,tzinfo=timezone.utc));p.goto(base,wait_until='domcontentloaded');p.evaluate('pickRestartSetup()')
  pre=p.evaluate('findPickRestart()');print(json.dumps({'width':w,'found':{k:v for k,v in pre.items() if k!='playLog'}}),flush=True)
  p.get_by_role('button',name='PUNT',exact=True).tap();p.wait_for_function("pickRestartState()?.phase==='post'&&!!pickRestartState().record?.clock",timeout=30000)
  a=p.evaluate('pickRestartState()');r=a['record'];d=r['clock'];assert r['result']=='PUNT' and r['punt']==pre['punt'] and d['opponentSource']=='physics' and d['opponentKickoffRestarts']==pre['restarts']
  assert d['opponentSnaps']==len(pre['playLog']) and d['opponent']==pre['duration'] and d['nextSpot']==pre['nextSpot']
  for rec in pre['restarts']:
   k=rec['afterSnap'];assert d['opponentPlayLog'][k-1]['deadReason']=='PICK SIX' and d['opponentPlayLog'][k]['spot']==rec['receivingSpot'] and d['opponentPlayLog'][k]['down']==1
  assert a['points']==14+pre['defensivePoints'] and a['defPoints']==17+pre['points']
  assert r['epa']['next']['p']==pre['punt']['receivingSpot'] and r['epa']['next']['sign']==-1
  p.get_by_text('Opponent drive · '+str(d['opponentSnaps'])+' physical snaps',exact=True).tap()
  assert 'Modeled clean kickoff: opponent ball at' in p.locator('#vquickreview').inner_text()
  p.get_by_role('button',name='NEXT DRIVE',exact=True).tap();p.wait_for_function("pickRestartState().phase==='pre'");assert p.evaluate('pickRestartState().next.spot')==a['next']['spot'] and not err
  print(json.dumps({'width':w,'physical':True,'actualTouch':True,'receipts':pre['restarts'],'epa':r['epa']['value'],'next':a['next'],'errors':err}),flush=True);c.close()
 b.close()
