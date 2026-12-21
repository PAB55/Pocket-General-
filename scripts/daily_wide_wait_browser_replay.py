"""Replay the same Shallow rollout in release and shadow builds; scratch assets only."""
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
index=(repo/'index.html').read_text()
worker=(repo/'engine/simulation-worker.js').read_text()
def variant(source):
 first='if(cleanWindow&&nearest>=4.65&&reach>.85&&elapsed<e.travel-DT&&e.height(elapsed+DT)>=1.05){'
 second='if(bestT>=DT&&bestReach<.90&&nextReach<=reach-.15){'
 assert source.count(first)==source.count(second)==1
 return source.replace(first,first.replace('4.65','4.2')).replace(second,
  'if((bestT>=DT&&bestReach<.90&&nextReach<=reach-.15&&nearest>=4.65)||(bestT>=DT&&bestReach<=.85&&nextReach<=reach-.075&&e.height(elapsed+bestT)>=1.1&&e.height(elapsed+bestT)<=2.45)){')
assert sys.argv[4] in ('release','shadow')
if sys.argv[4]=='shadow':
 index=variant(index);worker=variant(worker)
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
 c.route('**/*',route);p=c.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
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
  if row['release']['result']!='COMPLETE':
   p.get_by_role('button',name='Compare every throw',exact=True).tap()
   assert p.locator('#vscrub').is_visible()
   p.get_by_role('button',name='BACK TO GRADE',exact=True).tap()
  rows.append(row)
  print(j,row['scenario'],row['roll'],primary['type'],primary['releaseSeparation'],primary['catchAttempt'],primary['deadReason'],flush=True)
  if j<1:p.get_by_role('button',name='NEXT SNAP',exact=True).tap()
 assert not errors,errors
 assert rows[1]['id']=='SHIELD:2026_02_NO_BAL:2147'
 assert rows[1]['release']['result']==('COMPLETE' if sys.argv[4]=='shadow' else 'INCOMPLETE')
 if output:=os.environ.get('DAILY_WINDOW_REPORT'):
  Path(output).write_text(json.dumps(rows,indent=2))
