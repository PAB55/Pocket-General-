"""Compare real roster/campaign browser and worker passing benchmarks with no playing or save changes."""
import json,mimetypes,os
from pathlib import Path
from datetime import datetime,timezone
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1];base='https://pab55.github.io/Pocket-General-/'
raw=(root/'index.html').read_text();i=raw.rindex('})();')
html=raw[:i]+"""
window.setupReferenceAudit=async(team)=>{await loadCalibration();await requestRosters();const club=ensureRoster(makeCamp('dynasty',1,[],team));campaigns.dynasty=club;beginCampaign('dynasty');club.coachRole='both';restoreCampaign();return {team:club.team,mode};};
window.captureReference=async(state)=>{
 const stored=localStorage.getItem('pg-campaign-v1');
 camp.next={spot:state.spot,down:state.down,need:state.need,n:state.n};camp.pending=false;
 restoreCampaign();settlePreShift();preShift=null;buildSim();
 const input={...simulationInput(),reviewEP:snapEPTable?[...snapEPTable]:null,reviewClock:gameBoard?{...gameBoard}:null,reviewClockPolicy:clockPolicy},timeline=packLiveTimeline(),direct=lockSnapBenchmark(),worker=new Worker('./engine/simulation-worker.js?v='+SIMULATION_WORKER_VERSION);
 const ref=await new Promise((resolve,reject)=>{let timer=setTimeout(()=>reject(Error('timeout')),12000);worker.onmessage=e=>{clearTimeout(timer);if(e.data.ok)resolve(e.data.result);else reject(Error(e.data.error));};worker.onerror=reject;worker.postMessage({id:1,input,job:{kind:'reference',pocket:limit,timeline}},[timeline.frames.buffer]);}).finally(()=>worker.terminate());
 if(stored!==localStorage.getItem('pg-campaign-v1'))throw Error('save mutated');
 const {concept,coverage,down,need,route,frame,...scan}=direct||{};
 return {team:camp.team,state:structuredClone(state),scheme:s[5],concept:s[0],reference:ref,local:direct?{scan,frame}:null};
};
"""+raw[i:]
def norm(obj):
 if isinstance(obj,dict):
  for key in ['filmEPA','filmArrival','filmReturn']:
   if key in obj:assert obj[key] is None,(key,obj[key])
  return {k:norm(v) for k,v in obj.items() if k not in ['filmEPA','filmArrival','filmReturn']}
 if isinstance(obj,list):return [norm(v) for v in obj]
 return obj
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--disable-gpu','--no-sandbox'])
 rows=[]
 for j,team in enumerate(['BUF','BAL','KC','MIA','PHI','SF','DET','HOU','GB','SEA','DEN','LAR']):
  c=b.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,service_workers='block')
  def route(q):
   if not q.request.url.startswith(base):return q.abort()
   f=urlsplit(q.request.url[len(base):]).path or 'index.html'
   try:q.fulfill(body=html if f=='index.html' else (root/f).read_bytes(),content_type=mimetypes.guess_type(f)[0] or 'application/octet-stream')
   except OSError:q.abort()
  c.route('**/*',route);p=c.new_page();err=[];p.on('pageerror',lambda e:err.append(str(e)));p.clock.set_fixed_time(datetime(2026,12,24,20,tzinfo=timezone.utc))
  p.goto(base,wait_until='domcontentloaded');assert p.evaluate('setupReferenceAudit',team)=={'team':team,'mode':'dynasty'}
  for k in range(2):
   state={'spot':[25,48,78,91][(j+k)%4],'down':[1,2,3,1][(j+2*k)%4],'need':[10,7,3,2][(j+k)%4],'n':k*11+j}
   r=p.evaluate('captureReference',state)
   r['exact']=norm(r['local'])==norm(r['reference'])
   rows.append(r)
   if os.getenv('AUDIT_OUTPUT'):Path(os.environ['AUDIT_OUTPUT']).write_text(json.dumps(rows))
   assert r['exact'],(team,state,r['scheme'],r['concept'])
   print(team,r['scheme'],r['concept'],r['exact'],flush=True)
   assert not err,err
  c.close()
 assert len(rows)==24 and len({r["scheme"] for r in rows})>=8
 print(json.dumps({"actualBrowserStates":len(rows),"exact":sum(r["exact"] for r in rows),"evaluatedOptions":sum(r["reference"]["scan"]["tested"] for r in rows if r["reference"])}),flush=True)
 b.close()
