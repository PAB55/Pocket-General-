"""Read-only QA of current Daily Five release/arrival, in an isolated touch-browser context."""
import json, mimetypes, os, sys
from pathlib import Path
from datetime import datetime, timezone
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
repo=Path(__file__).resolve().parents[1]
base='https://pab55.github.io/Pocket-General-/'
hook="""
let armed=null,sent=false,rolled=false,selection=null,error=null;
window.arm=(setup)=>{armed=setup;sent=false;rolled=false;selection=null;error=null;};
const fields=['i','type','result','deadReason','gain','release','releaseSeparation','pressure','catchAttempt','offTarget','passContact','target','intendedTarget','prob','risk','executionChance','end'];
const sample=e=>Object.fromEntries(fields.map(k=>[k,e?.[k]??null]));
window.audit=()=>({phase,settled:!preShift,selection,error,scenario:[s[0],s[5]],seed:seedPlay,
 release:record&&sample(record),roll:record?.rollVisual?.dir??null,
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
   const open=choices.filter(e=>e.depth<=24&&e.releaseSeparation>=3);
   const direct=open.filter(e=>e.result==='INCOMPLETE');
   const compare=x=>x.releaseSeparation+(x.catchAttempt?.separation??0)*.8;
   // Select misses for review, not for estimating rates; forced case is chosen independently in Python.
   const primary=(armed.target!==null?choices.find(c=>c.i===armed.target&&c.type==='bullet'):null)??(direct.length?direct:open.length?open:choices).sort((a,b)=>compare(b)-compare(a))[0];
   selection={choices,primary};choose(primary.i);
   document.querySelector('#vactions [data-pass-style="'+primary.type+'"]').click();
  }catch(e){error=String(e);}});
 }
 return result;
};
"""
index=(repo/'index.html').read_text()
idx=index.rindex('})();')
html=index[:idx]+hook+index[idx:]
day,width,kind=sys.argv[1],int(sys.argv[2]),sys.argv[3]
assert kind in ('pocket','roll')
force=len(sys.argv)>4 and sys.argv[4]=='mills'
if force: assert day=='21'  # only December 21 ends in the Mills control
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),args=['--disable-gpu'])
 c=b.new_context(viewport={'width':width,'height':844 if width==390 else 658},is_mobile=True,has_touch=True,device_scale_factor=2,service_workers='block')
 def route(q):
  if not q.request.url.startswith(base):return q.abort()
  file=urlsplit(q.request.url[len(base):]).path or 'index.html'
  try:q.fulfill(body=html if file=='index.html' else (repo/file).read_bytes(),content_type=mimetypes.guess_type(file)[0] or 'application/octet-stream')
  except OSError:q.abort()
 c.route('**/*',route);p=c.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
 p.clock.set_fixed_time(datetime(2026,12,int(day),19,tzinfo=timezone.utc))
 p.goto(base,wait_until='domcontentloaded')
 p.locator('#navdaily').tap()
 rows=[]
 for j in range(5):
  p.wait_for_function("audit().phase==='pre'&&audit().settled")
  p.evaluate('arm',{'roll':kind=='roll','at':.95,'target':2 if force and j==4 else None})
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
  if j<4:p.get_by_role('button',name='NEXT SNAP',exact=True).tap()
 assert not errors,errors
 if output:=os.environ.get('DAILY_WINDOW_REPORT'):
  Path(output).write_text(json.dumps(rows,indent=2))
