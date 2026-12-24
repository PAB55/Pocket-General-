"""No save mutation: actual hydrated dynasty roster inputs, real local worker, same-drive determinism."""
import json,mimetypes,os
from pathlib import Path
from urllib.parse import urlsplit
from datetime import datetime,timezone
from playwright.sync_api import sync_playwright
root=Path(os.environ.get('PG_ROOT',Path(__file__).resolve().parents[1]));base='https://pab55.github.io/Pocket-General-/'
source=(root/'index.html').read_text();pos=source.rindex('})();')
source=source[:pos]+"""
window.latencySetup=async()=>{
 await loadCalibration();await requestRosters();
 const c=ensureRoster(makeCamp('dynasty',1,[],'BUF'));campaigns.dynasty=c;beginCampaign('dynasty');
 restoreCampaign();settlePreShift();preShift=null;
 const before=JSON.stringify(c);
 return {club:c.team,opponent:opponent(c),sourceSeason:c.sourceSeason,realRosterSeason:c.realRosterSeason,opponentRosterNames:rosterStarters(c.cpuLeague.clubs[opponent(c)],'QB').map(p=>p.name),before,worker:SIMULATION_WORKER_VERSION};
};
window.latencyAudit=async()=>{
 const before=JSON.stringify(camp),save=localStorage.getItem('pg-campaign-v1'),rows=[];
 const combos=[{spot:2,q:1,sec:900,lead:0,avail:900},{spot:25,q:2,sec:470,lead:7,avail:470},{spot:25,q:4,sec:120,lead:-7,avail:120},{spot:55,q:3,sec:900,lead:-14,avail:900},{spot:75,q:4,sec:95,lead:3,avail:95},{spot:95,q:4,sec:60,lead:-4,avail:60}];
 const sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x))))).map(x=>x.toString(16).padStart(2,'0')).join('');
 const run=async(input)=>{let t0=performance.now();const worker=new Worker('./engine/simulation-worker.js?v='+SIMULATION_WORKER_VERSION);try{
  const r=await new Promise((res,rej)=>{const t=setTimeout(()=>rej(Error('worker timed out')),20000);worker.onmessage=e=>{clearTimeout(t);res(e.data)};worker.onerror=e=>{clearTimeout(t);rej(e)};worker.postMessage({id:1,input,job:{kind:'opponent-drive'}})});
  const wall=performance.now()-t0; if(!r.ok||!validOpponentPhysics(r.result,input))throw Error('Invalid opponent result '+JSON.stringify(r));
  const p=r.result;return {wall,compute:r.computeMs,duration:p.duration,snaps:p.snaps,kind:p.kind,points:p.points,defensivePoints:p.defensivePoints,hash:await sha(p),acts:p.playLog.map(x=>x.concept||x.call)};
 }finally{worker.terminate()}};
 for(let i=0;i<combos.length;i++)for(let j=0;j<1;j++){
  const x=combos[i],probe=JSON.parse(before);probe.quarter=x.q;probe.seconds=x.sec;probe.defPoints=14+Math.max(0,x.lead);probe.points=14+Math.max(0,-x.lead);
  const input=opponentPhysicsInput(probe,x.spot,hash32('latency-gate:'+i+':'+j),x.avail,true);if(!input)throw Error('No production input');
  const original=JSON.stringify(input),a=await run(input),b=await run(input);
  if(a.hash!==b.hash||original!==JSON.stringify(input))throw Error('Nondeterministic output or input mutation');
  rows.push({context:x,seed:input.seed,team:input.team,input,a,b});
 }
 return {rows,noCampMutation:before===JSON.stringify(camp),saveUnchanged:save===localStorage.getItem('pg-campaign-v1')};
};
"""+source[pos:]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--disable-gpu','--no-sandbox'])
 for w,h in [(390,844)]:
  c=b.new_context(viewport={'width':w,'height':h},is_mobile=True,has_touch=True,service_workers='block')
  def route(r):
   if not r.request.url.startswith(base):return r.abort()
   path=urlsplit(r.request.url[len(base):]).path or 'index.html'
   if path.startswith('data/scenarios/'):return r.abort()
   try:r.fulfill(status=200,body=source if path=='index.html' else (root/path).read_bytes(),content_type=mimetypes.guess_type(path)[0] or 'application/octet-stream')
   except OSError:r.abort()
  c.route('**/*',route);p=c.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
  p.clock.set_fixed_time(datetime(2026,12,23,20,tzinfo=timezone.utc))
  p.goto(base,wait_until='domcontentloaded');p.wait_for_timeout(1000)
  setup=p.evaluate('latencySetup()');setup.pop('before',None)
  print('setup',w,setup,flush=True)
  a=p.evaluate('latencyAudit()');assert a['noCampMutation'] and a['saveUnchanged'] and not errors,(a,errors)
  rows=a['rows'];samples=[r[k] for r in rows for k in ('a','b')]
  def q(key,p):x=sorted(r[key] for r in samples);return x[min(len(x)-1,int(len(x)*p))]
  fixture=json.loads((root/'data/diagnostics/opponent-native-v1.json').read_text())
  assert fixture['schema']==1 and fixture['workerVersion']==setup['worker'] and len(fixture['cases'])==len(rows)
  for case, row in zip(fixture['cases'],rows):assert case['input']==row['input'],case['label']
  print(json.dumps({'width':w,'matchedProductionFixtureInputs':len(rows),'validDeterministicReceipts':len(samples),'noCampMutation':a['noCampMutation'],'saveUnchanged':a['saveUnchanged']}),flush=True)
  c.close()
 b.close()
