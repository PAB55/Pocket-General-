"""Check the Shallow rollout, actual Film Room checkpoint, and worker replay version."""
import json, mimetypes, os, sys
from pathlib import Path
from datetime import datetime, timezone
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
repo=Path(__file__).resolve().parents[1]
base='https://pab55.github.io/Pocket-General-/'
hook="""
let armed=null,sent=false,rolled=false,selection=null,error=null;
window.qaReady=async(warm)=>{if(warm)await loadHostedSeason(false);await loadCalibration();await requestRosters();return activeScripts().length;};
window.qaEvidence=()=>buildThrowEvidence(record);
window.qaFilm=()=>({phase,time:t,version:SIMULATION_WORKER_VERSION,at:actualPassExplanation(record)?.at,score:record?.score,epa:record?.epa?.value,catchAt:record?.catchAt});
window.arm=(setup)=>{armed=setup;sent=false;rolled=false;selection=null;error=null;};
const fields=['i','type','result','deadReason','gain','release','releaseSeparation','pressure','catchAttempt','offTarget','passContact','target','intendedTarget','prob','risk','executionChance','end'];
const sample=e=>Object.fromEntries(fields.map(k=>[k,e?.[k]??null]));
window.audit=()=>({phase,settled:!preShift,selection,error,scenario:[s[0],s[5]],seed:seedPlay,
 release:record&&sample(record),roll:record?.rollVisual?.dir??null,score:record?.score??null,stats:sessionStats, id:scenarioInfo.id,
 feedback:record&&actualPassExplanation(record)?.message,epa:record?.epa?.value,workers:typeof physicsJobCount==='undefined'?null:physicsJobCount});
const originalDraw=draw;
draw=function(){
 const result=originalDraw();
 if(!armed||phase!=='live'||physicsPending)return result;
 if(armed.roll&&!rolled&&t>=.48){
  rolled=true;queueMicrotask(()=>{try{if(phase==='live'){t=.48;extend(1);}}catch(e){error=String(e);}});return result;
 }
 if(!sent&&(!armed.roll||extended)&&t>=armed.at){
  sent=true;queueMicrotask(()=>{try{
   if(phase!=='live')return;
   t=armed.at;playbackStamp=performance.now()+1000;
   const origin=visualQB(t), f=frameAt(t);
   const choices=[];
   for(let i=0;i<5;i++)if(availableReceiver(i,t)){
    for(const type of ['bullet','touch','lob']){
     const ev=evaluate(i,type,t);
     const out=resolvePassFlight({...ev,captureCatchAttempt:true});
     const aim=ev.intendedTarget??ev.target;
     choices.push({...sample(out),releaseSeparation:Math.min(...f.cv.concat(f.ru).map(d=>dist(d,f.rx[i]))),depth:Math.abs((aim?.z??origin.z)-origin.z),explanation:actualPassExplanation(out)?.message});
    }
   }
   const primary=choices.find(c=>c.i===(armed.rep===1?2:1)&&c.type===(armed.rep===1?'bullet':'touch'));
   selection={choices,primary};choose(primary.i);
   document.querySelector('#vactions [data-pass-style="'+primary.type+'"]').click();
  }catch(e){error=String(e);}});
 }
 return result;
};
"""
variant=sys.argv[4]
assert variant in ('baseline','candidate','candidate-miss')
index=Path(os.environ.get('BASE_HTML',repo/'index.html')).read_text()
worker=Path(os.environ.get('BASE_WORKER',repo/'engine/simulation-worker.js')).read_text()
expected_version=716 if variant=='baseline' else 717
if variant=='candidate-miss':
 # Change only the already-chosen catch draw for the second snap. Forecasts
 # do not sample that draw, and the release position and coverage stay fixed.
 import re
 def missed_draw(source):
  result,count=re.subn(r'catchRoll=(noise\(7120.+?\))(?=,contacted=)',
   r'catchRoll=(e.i===2&&e.type==="bullet"&&e.release===1.5?1:\1)',source)
  assert count==1
  return result
 index,worker=map(missed_draw,(index,worker))
idx=index.rindex('})();')
html=index[:idx]+hook+index[idx:]
day,width,kind=sys.argv[1],int(sys.argv[2]),sys.argv[3]
assert kind in ('pocket','roll')
warm=False
assert day=='8' and kind=='roll'
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),args=['--disable-gpu'])
 c=b.new_context(viewport={'width':width,'height':844 if width==390 else 658},is_mobile=True,has_touch=True,device_scale_factor=2,service_workers='block')
 def route(q):
  if not q.request.url.startswith(base):return q.abort()
  file=urlsplit(q.request.url[len(base):]).path or 'index.html'
  if file.startswith('data/scenarios/') and not warm:return q.abort()
  try:q.fulfill(body=html if file=='index.html' else worker if file=='engine/simulation-worker.js' else (repo/file).read_bytes(),content_type=mimetypes.guess_type(file)[0] or 'application/octet-stream')
  except OSError:q.abort()
 c.route('**/*',route);p=c.new_page();errors=[];requests=[];p.on('pageerror',lambda e:errors.append(str(e)));p.on('request',lambda q:requests.append(q.url))
 p.clock.set_fixed_time(datetime(2026,12,int(day),19,tzinfo=timezone.utc))
 p.goto(base,wait_until='domcontentloaded')
 count=p.evaluate('qaReady',warm)
 assert (count>10000) if warm else (0<count<10000),count
 p.locator('#navdaily').tap()
 rows=[]
 for j in range(2):
  p.wait_for_function("audit().phase==='pre'&&audit().settled")
  p.evaluate('arm',{'roll':True,'at':1.5 if j==1 else .95,'rep':j})
  p.get_by_role('button',name='SNAP BALL',exact=True).tap()
  p.wait_for_function("audit().phase==='post'||!!audit().error", timeout=30000)
  p.get_by_role('button',name='TEACH TAPE',exact=True).wait_for(timeout=15000)
  row=p.evaluate('audit()')
  assert not row['error'],row['error']
  primary=row['selection']['primary']
  assert abs(primary['releaseSeparation']-row['release']['releaseSeparation'])<1e-9
  assert all(primary[k]==row['release'][k] for k in ['i','type','release','result','catchAttempt','passContact']), (primary,row['release'])
  p.get_by_role('button',name='Compare every throw',exact=True).tap()
  assert p.locator('#vscrub').is_visible()
  p.get_by_role('button',name="VIEW CATCH ATTEMPT",exact=True).tap()
  film=p.evaluate('qaFilm()')
  assert film['version']==expected_version
  assert abs(film['time']-film['at'])<1e-8 and abs(film['time']-row['release']['release']-row['release']['catchAttempt']['elapsed'])<1e-8
  assert film['score']==row['score'] and film['epa']==row['epa']
  assert film['score'] is not None and film['epa'] is not None
  if j==1 and variant=='candidate':
   receipt=p.evaluate('qaEvidence()')
   assert receipt and receipt['workerVersion']==expected_version
   assert receipt['outcome']['catchAt']==film['catchAt'] and receipt['outcome']['result']=='COMPLETE'
   if path:=os.environ.get('DAILY_THROW_EVIDENCE'):Path(path).write_text(json.dumps(receipt))
  p.get_by_role('button',name='BACK TO GRADE',exact=True).tap()
  assert p.evaluate('audit()')['score']==row['score']
  row['film']=film
  rows.append(row)
  print(j,row['scenario'],row['roll'],primary['type'],primary['releaseSeparation'],primary['catchAttempt'],primary['deadReason'],flush=True)
  if j<1:p.get_by_role('button',name='NEXT SNAP',exact=True).tap()
 assert not errors,errors
 assert rows[1]['id']=='SHIELD:2026_02_NO_BAL:2147'
 assert rows[1]['release']['result']==('COMPLETE' if variant=='candidate' else 'INCOMPLETE')
 assert all(x.endswith('?v='+str(expected_version)) for x in requests if 'simulation-worker.js' in x)
 assert any('simulation-worker.js' in x for x in requests)
 if output:=os.environ.get('DAILY_WINDOW_REPORT'):
  Path(output).write_text(json.dumps(rows,indent=2))
