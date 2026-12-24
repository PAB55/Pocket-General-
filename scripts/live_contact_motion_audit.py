"""Real Daily Five game entry, controlled release time; record actual draw pose and live positions."""
import json,os,mimetypes
from datetime import datetime,timezone
from urllib.parse import urlsplit
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1];base='https://pab55.github.io/Pocket-General-/'
hook="""
let armed=null,thrown=false,draws=[],fixed=[],actors=null;
const originalPlayer=player,originalSprite=tacticalSprite,originalDraw=draw;
let who=null,callingSprite=false,bodyYaw=null;
const initialAxes=window.PGTacticalLocomotion.bodyAxes;
window.PGTacticalLocomotion.bodyAxes=function(yaw){if(callingSprite)bodyYaw=yaw;return initialAxes(yaw);};
player=function(p,def,i,l,isqb,role,pose,mesh){
 if(armed&&phase==='live'){const f=visualFrame(t),key=isqb?'qb':def?(l?'ru':'cv'):l?'ol':'rx',idx=isqb?0:f[key].findIndex(a=>a.x===p.x&&a.z===p.z);who=key+idx;}
 try{return originalPlayer(p,def,i,l,isqb,role,pose,mesh)}finally{who=null;}
};
tacticalSprite=function(x,y,r,def,color,role,m,uniform,p){
 callingSprite=true;bodyYaw=null;
 let result;try{result=originalSprite(x,y,r,def,color,role,m,uniform,p);}finally{callingSprite=false;}
 if(armed&&phase==='live'&&who&&m?.tactical){
  let contact=m.contact&&dist(p,m.contact)>.05,raw=contact?Math.atan2(m.contact.x-p.x,m.contact.z-p.z):m.tactical.yaw;
  draws.push({at:t,key:who,pos:p,contact:contact?m.contact:null,yaw:bodyYaw??raw,rawYaw:raw,trackYaw:m.tactical.yaw,brace:m.tactical.brace??null,pace:m.pace});
 }
 return result;
};
window.armContact=(mode)=>{armed=mode;thrown=false;draws=[];fixed=[];actors=null;};
draw=function(){
 const out=originalDraw();
 if(armed&&!thrown&&phase==='live'&&!physicsPending&&t>=Math.min(2.1,limit-.12)){
  thrown=true;queueMicrotask(()=>{
   if(phase!=='live')return;
   t=Math.min(2.1,limit-.12);playbackStamp=performance.now()+1000;
   // At the actual live frame, capture the authoritative world trajectory and
   // the deterministic renderer pose before the event or replay exists.
   for(let k=0;k/60<=t;k++){
    let at=k/60,f=visualFrame(at),tactical=tacticalTrackAt(at,null);
    fixed.push({at,f,q:visualQB(at),tactical});
   }
   let ev=[];
   for(let i=0;i<5;i++)if(availableReceiver(i,t))for(let type of ['bullet','touch','lob']){let a=evaluate(i,type,t);ev.push({i,type,score:a.score,risk:a.risk});}
   ev.sort((a,b)=>armed==='low'?a.score-b.score:b.score-a.score);
   let opt=ev[0];actors=opt;choose(opt.i);
   document.querySelector(phase==='choose'?'#vactions [data-pass-style='+opt.type+']':'#vadjust [data-trajectory='+opt.type+']').click();
  });
 }
 return out;
};
window.contactAudit=()=>({concept:s[0],cover:s[5],seed:seedPlay,spot:s[3],backend:performanceBackend(),actors,record:{i:record.i,type:record.type,result:record.result,gain:record.gain,score:record.score,epa:record.epa?.value,release:record.release,end:record.end},draws,fixed});
startReferenceRequest=()=>{};
"""
raw=Path(os.getenv('AUDIT_INDEX',str(root/'index.html'))).read_text();idx=raw.rindex('})();');html=raw[:idx]+hook+raw[idx:]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 receipts=[]
 for day in tuple(map(int,os.getenv('AUDIT_DAYS','22,23').split(','))):
  width=int(os.getenv('AUDIT_WIDTH','390'));c=b.new_context(viewport={'width':width,'height':844 if width==390 else 658},is_mobile=True,has_touch=True,device_scale_factor=2,service_workers='block')
  def route(q):
   if not q.request.url.startswith(base):return q.abort()
   f=urlsplit(q.request.url[len(base):]).path or 'index.html'
   try:
    body=html if f=='index.html' else Path(os.environ['AUDIT_LOCOMOTION']).read_bytes() if f=='engine/tactical-locomotion.js' and 'AUDIT_LOCOMOTION' in os.environ else (root/f).read_bytes()
    q.fulfill(body=body,content_type=mimetypes.guess_type(f)[0] or 'application/octet-stream')
   except OSError:q.abort()
  c.route('**/*',route);p=c.new_page();err=[];p.on('pageerror',lambda e:err.append(str(e)))
  p.clock.set_fixed_time(datetime(2026,12,day,20,tzinfo=timezone.utc));p.goto(base,wait_until='domcontentloaded');p.locator('#navdaily').tap()
  n=int(os.getenv('AUDIT_SNAPS','5'))
  for j in range(n):
   p.wait_for_function("document.querySelector('#pg5').dataset.phase==='pre'")
   p.evaluate('armContact','low' if j%2 else 'high');p.get_by_role('button',name='SNAP BALL',exact=True).tap()
   p.wait_for_function("document.querySelector('#pg5').dataset.phase==='post'",timeout=40000)
   x=p.evaluate('contactAudit()');assert not err,err;x['day']=day;x['snap']=j;receipts.append(x)
   print(json.dumps({k:x[k] for k in ['day','snap','concept','cover','backend','actors','record']}),flush=True)
   Path(os.environ['AUDIT_OUTPUT']).write_text(json.dumps(receipts))
   if j<n-1:p.get_by_role('button',name='NEXT SNAP',exact=True).tap()
  c.close()
 b.close()
