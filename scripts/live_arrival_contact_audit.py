"""Actual resolved pass snaps; compare line body facing around arrival in live and Film Room."""
import json,os,mimetypes
from datetime import datetime,timezone
from urllib.parse import urlsplit
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1];base='https://pab55.github.io/Pocket-General-/'
hook="""
let armed=null,thrown=false,samples=[],controlled=[],sampling=null;
let who=null,calling=false,bodyYaw=null;
const origAxes=window.PGTacticalLocomotion.bodyAxes;
window.PGTacticalLocomotion.bodyAxes=function(y){if(calling)bodyYaw=y;return origAxes(y);};
const origPlayer=player,origSprite=tacticalSprite,origDraw=draw;
player=function(p,def,i,l,isqb,role,pose,mesh){
 if(armed&&l&&!isqb&&(sampling||phase==='flight'||phase==='yac')){const f=visualFrame(t),key=def?'ru':'ol',j=f[key].findIndex(a=>a.x===p.x&&a.z===p.z);if(j>=0)who=key+j;}
 try{return origPlayer(p,def,i,l,isqb,role,pose,mesh)}finally{who=null;}
};
tacticalSprite=function(x,y,r,def,color,role,m,uniform,p){
 calling=true;bodyYaw=null;let result;try{result=origSprite(x,y,r,def,color,role,m,uniform,p);}finally{calling=false;}
 if(who&&m?.tactical&&Number.isFinite(bodyYaw)){
  let row={at:t,key:who,phase,bodyYaw,trackYaw:m.tactical.yaw,brace:m.tactical.brace,contact:!!m.contact,tackle:!!m.tackleActor,pos:p};
  if(sampling)controlled.push({...row,mode:sampling});
  else if(phase==='flight'||phase==='yac'){const arrival=flight?.catchAt??flight?.end;if(Number.isFinite(arrival)&&Math.abs(t-arrival)<.28)samples.push(row);}
 }
 return result;
};
window.arrivalReady=()=>phase==='pre'&&!preShift;
window.armArrival=goal=>{armed=goal;thrown=false;samples=[];controlled=[];};
draw=function(){
 const rv=origDraw();
 if(armed&&!thrown&&phase==='live'&&!physicsPending&&t>=1){
  thrown=true;queueMicrotask(()=>{if(phase!=='live')return;t=1;playbackStamp=performance.now()+1000;
   const options=[];for(let j=0;j<5;j++)if(availableReceiver(j,t))for(const type of ['bullet','touch','lob']){
    const ev=evaluate(j,type,t),out=resolvePassFlight({...ev,captureCatchAttempt:true});options.push({i:j,type,result:out.result,end:out.end,risk:ev.risk,prob:ev.prob});
   }
   const opt=options.filter(o=>o.result===armed).sort((a,b)=>a.i-b.i)[0]||options.sort((a,b)=>armed==='INTERCEPTION'?b.risk-a.risk:b.prob-a.prob)[0];choose(opt.i);document.querySelector(phase==='choose'?'#vactions [data-pass-style='+opt.type+']':'#vadjust [data-trajectory='+opt.type+']').click();
  });
 }
 return rv;
};
window.arrivalAudit=()=>{
 const e=record,arrival=e.catchAt,save={phase,t,flight,teachStage,replay};const offsets=[-1/60,0,1/60,3/60,6/60,10/60];
 const oldRecord=JSON.stringify({result:e.result,gain:e.gain,score:e.score,epa:e.epa?.value,release:e.release,end:e.end});
 if(e.runFrames&&e.end-arrival>.18){
  for(let mode of ['live','film']){
   tacticalTrack=null;sampling=mode;flight=e;teachStage=-1;replay=true;
   for(let off of offsets){t=arrival+off;phase=mode==='film'?'film':off<0?'flight':'yac';origDraw();}
  }
 }
 sampling=null;({phase,t,flight,teachStage,replay}=save);tacticalTrack=null;origDraw();
 if(oldRecord!==JSON.stringify({result:e.result,gain:e.gain,score:e.score,epa:e.epa?.value,release:e.release,end:e.end}))throw Error('record changed');
 return {scenario:s[0],cover:s[5],record:{result:e.result,gain:e.gain,score:e.score,epa:e.epa?.value,release:e.release,end:e.end,arrival:e.catchAt??null},samples,controlled};
};
startReferenceRequest=()=>{};
"""
raw=Path(os.getenv('AUDIT_INDEX',str(root/'index.html'))).read_text();i=raw.rindex('})();');html=raw[:i]+hook+raw[i:]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 receipts=[]
 for day in tuple(map(int,os.getenv('AUDIT_DAYS','22,23').split(','))):
  width=int(os.getenv('AUDIT_WIDTH','390'));c=b.new_context(viewport={'width':width,'height':844 if width==390 else 658},is_mobile=True,has_touch=True,device_scale_factor=2,service_workers='block')
  def route(q):
   if not q.request.url.startswith(base):return q.abort()
   f=urlsplit(q.request.url[len(base):]).path or 'index.html'
   try:q.fulfill(body=html if f=='index.html' else (Path(os.environ['AUDIT_HELMET']).read_bytes() if f=='engine/helmet-gpu.js' and 'AUDIT_HELMET' in os.environ else (root/f).read_bytes()),content_type=mimetypes.guess_type(f)[0] or 'application/octet-stream')
   except OSError:q.abort()
  c.route('**/*',route);p=c.new_page();err=[];p.on('pageerror',lambda e:err.append(str(e)))
  p.clock.set_fixed_time(datetime(2026,12,day,20,tzinfo=timezone.utc));p.goto(base,wait_until='domcontentloaded');p.locator('#navdaily').tap()
  targets=['COMPLETE','INTERCEPTION','COMPLETE'][:int(os.getenv('AUDIT_SNAPS','3'))]
  for j,target in enumerate(targets):
   p.wait_for_function("arrivalReady()")
   p.evaluate('armArrival',target);p.get_by_role('button',name='SNAP BALL',exact=True).tap()
   p.wait_for_function("document.querySelector('#pg5').dataset.phase==='post'",timeout=40000)
   r=p.evaluate('arrivalAudit()');assert not err,err;r['day']=day;r['snap']=j;receipts.append(r)
   print(json.dumps({k:r[k] for k in ['day','snap','scenario','record']}),len(r['samples']),len(r['controlled']),flush=True)
   Path(os.environ['AUDIT_OUTPUT']).write_text(json.dumps(receipts))
   if j<len(targets)-1:p.get_by_role('button',name='NEXT SNAP',exact=True).tap()
  c.close()
 b.close()
