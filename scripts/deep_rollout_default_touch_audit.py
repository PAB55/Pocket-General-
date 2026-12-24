"""Actual Daily Five live ball draws and exact replay projection sampled every flight tick."""
import json,os,mimetypes
from datetime import datetime,timezone
from urllib.parse import urlsplit
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1];base='https://pab55.github.io/Pocket-General-/'
hook="""
let armed=null,thrown=false,rolled=false,draws=[],action=null,auditInput=null,lockReady=false;
const origBall=drawFootball,origDraw=draw;
drawFootball=function(x,y,r,angle,spin,contrast){
 if(armed&&phase==='flight'&&flight){const b=visibleBall(flight,Math.max(0,t-flight.release));draws.push({at:t,x,y,r,world:b.p,height:b.height,low:cameraLow,depth:VIEW_YARDS,w:W,h:H});}
 return origBall(x,y,r,angle,spin,contrast);
};
window.armBall=kind=>{armed=kind;thrown=false;rolled=false;draws=[];action=null;auditInput=null;lockReady=false;};
window.ballReady=()=>phase==='pre'&&!preShift;
draw=function(){
 const v=origDraw();
 if(!armed||thrown||phase!=='live'||physicsPending)return v;
 if(armed==='rollout'&&!rolled&&t>=.55){rolled=true;queueMicrotask(()=>{if(phase==='live'){t=.55;extend(1);}});return v;}
 const at=Math.min(armed==='quick'?1.05:2.1,limit-.15);
 if(t>=at){thrown=true;queueMicrotask(()=>{if(phase!=='live')return;t=at;playbackStamp=performance.now()+1000;
  const options=[];
  for(let i=0;i<5;i++)if(availableReceiver(i,t))for(let type of ['lob','bullet','touch']){
   let e=evaluate(i,type,t);if(!e.target)continue;
   options.push({i,type,depth:e.target.z,x:e.target.x,score:e.score,risk:e.risk,prob:e.prob});
  }
  const score=e=>armed==='sideline'?Math.abs(e.x)*2+e.depth*.15+(e.type==='lob'?3:0):armed==='quick'?e.score+(e.type==='bullet'?15:0):e.depth+(e.type==='lob'?6:0);
  const opt=options.sort((a,b)=>score(b)-score(a))[0];action=opt;auditInput=JSON.parse(JSON.stringify(simulationInput()));cancelAnimationFrame(raf);playbackStamp=performance.now()+100000;origDraw();lockReady=true;
 });}
 return v;
};
window.ballTouch=()=>{let h=hits.filter(h=>h.i===action?.i).at(-1),box=cv.getBoundingClientRect();return {ready:lockReady,phase,pick,i:action?.i,type:action?.type,hit:h?{x:box.left+h.x/W*box.width,y:box.top+h.y/H*box.height}:null,backend:performanceBackend()};};
window.ballAudit=()=>{
 const e=record,save={t,phase,cameraLow,flight,teachStage,replay},samples=[],from=e.release,end=e.catchAt??e.end;
 if(Number.isFinite(from)&&e.i>=0){
  phase='film';teachStage=-1;replay=true;flight=e;
  for(let k=0;k<Math.ceil((end-from)/DT)+1;k++){
   t=Math.min(end,from+k*DT);updateCamera();let elapsed=t-from,screen=screenBall(e,elapsed),b=visibleBall(e,elapsed),s=flightVisualStyle(e.type);
   samples.push({at:t,x:screen.x,y:screen.y,r:cl(s.radius*screen.k,3.1,5.2),world:b.p,height:b.height,low:cameraLow,depth:VIEW_YARDS,w:W,h:H});
  }
 }
 ({t,phase,cameraLow,flight,teachStage,replay}=save);return {concept:s[0],cover:s[5],spot:s[3],action,auditInput,record:{result:e.result,gain:e.gain,epa:e.epa?.value,score:e.score,release:e.release,end:e.end,arrival:e.catchAt??null,reason:e.deadReason,offTarget:e.offTarget??null,actualSeparation:e.actualSeparation??null,executionChance:e.executionChance??null,catchAttempt:e.catchAttempt??null,passContact:e.passContact??null,pressure:e.pressure??null,from:e.from??null,target:e.target??null},draws,samples};
};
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
   try:q.fulfill(body=html if f=='index.html' else (root/f).read_bytes(),content_type=mimetypes.guess_type(f)[0] or 'application/octet-stream')
   except OSError:q.abort()
  c.route('**/*',route);p=c.new_page();err=[];p.on('pageerror',lambda e:err.append(str(e)));p.clock.set_fixed_time(datetime(2026,12,day,20,tzinfo=timezone.utc))
  p.goto(base,wait_until='domcontentloaded');p.locator('#navdaily').tap()
  targets=['deep','sideline','deep','rollout','quick'][:int(os.getenv('AUDIT_SNAPS','5'))]
  for j,target in enumerate(targets):
   p.wait_for_function("ballReady()");p.evaluate('armBall',target);p.get_by_role('button',name='SNAP BALL',exact=True).tap()
   p.wait_for_function("ballTouch().ready",timeout=40000)
   p.locator('#vfield').scroll_into_view_if_needed();hit=p.evaluate('ballTouch()');assert hit['hit'] and hit['backend']=='gpu-field',hit
   p.touchscreen.tap(hit['hit']['x'],hit['hit']['y']);p.wait_for_function("ballTouch().phase==='choose'&&ballTouch().pick===ballTouch().i")
   p.locator('#vactions [data-pass-style='+hit['type']+']').tap()
   p.wait_for_function("document.querySelector('#pg5').dataset.phase==='post'",timeout=40000)
   r=p.evaluate('ballAudit()');assert not err,err
   p.get_by_role('button',name='Compare every throw',exact=True).tap();assert p.locator('#vscrub').is_visible()
   p.get_by_role('button',name='BACK TO GRADE',exact=True).tap();assert p.evaluate('ballAudit()')['record']==r['record']
   r['day']=day;r['snap']=j;r['kind']=target;receipts.append(r)
   print(json.dumps({k:r[k] for k in ['day','snap','concept','spot','kind','action','record']}),len(r['draws']),len(r['samples']),flush=True)
   Path(os.environ['AUDIT_OUTPUT']).write_text(json.dumps(receipts))
   if j<len(targets)-1:p.get_by_role('button',name='NEXT SNAP',exact=True).tap()
  c.close()
 b.close()
