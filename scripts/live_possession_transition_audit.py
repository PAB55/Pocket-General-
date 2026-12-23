import json,os,mimetypes
from datetime import datetime,timezone
from urllib.parse import urlsplit
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1];base='https://pab55.github.io/Pocket-General-/'
hook="""
let arm=null,thrown=false,rows=[],selected=null,continuationReceipt=null;
window.armTransition=(goal)=>{arm=goal;thrown=false;rows=[];selected=null;continuationReceipt=null;};
const origContinue=applyContinuation;
applyContinuation=function(event,kind){
 const ready=continuation?.event===event&&continuation.kind===kind&&!!continuation.result,begin=performance.now(),out=origContinue(event,kind);
 continuationReceipt={ready,wall:performance.now()-begin,kind};return out;
};
const origDraw=draw;
draw=function(){
 const rv=origDraw();
 if(arm&&['flight','yac','scramble'].includes(phase)){const a=visualFrame(t),q=visualQB(t);rows.push({phase,t,wall:performance.now(),q,rx:a.rx,cv:a.cv,ru:a.ru,ol:a.ol,rate:typeof playbackRateAt==='function'?playbackRateAt(phase,t,flight,focusPlay(),mode,snapLiveRate):presentationRate(phase,focusPlay(),mode,snapLiveRate)});}
 if(arm&&!thrown&&phase==='live'&&!physicsPending&&t>=1.0){
  thrown=true;queueMicrotask(()=>{if(phase!=='live')return;
   t=1;playbackStamp=performance.now()+1000;
   const options=[];for(let j=0;j<5;j++)if(availableReceiver(j,t))for(const type of ['bullet','touch','lob']){
    const ev=evaluate(j,type,t),out=resolvePassFlight({...ev,captureCatchAttempt:true});
    options.push({i:j,type,result:out.result,end:out.end,pick:out.pickDef,risk:ev.risk,prob:ev.prob});
   }
   const opt=options.filter(o=>o.result===arm).sort((a,b)=>a.i-b.i)[0]||options.sort((a,b)=>arm==='INTERCEPTION'?b.risk-a.risk:b.prob-a.prob)[0];
   if(!opt)throw Error('No options');selected={opt,options:options.map(o=>({i:o.i,type:o.type,result:o.result}))};choose(opt.i);
   const button=document.querySelector(phase==='choose'?'#vactions [data-pass-style='+opt.type+']':'#vadjust [data-trajectory='+opt.type+']');button.click();
  });
 }
 return rv;
};
window.transitionAudit=()=>{
 const e=record,positions=at=>{let f=visualFrame(at);return [visualQB(at),...f.rx,...f.ol,...f.ru,...f.cv];};
 const check=(at)=>{
  if(!Number.isFinite(at)||at<=0||at>=e.end-1e-5)return null;
  const pre=positions(at-1e-6),post=positions(at+1e-6),h=1/60,a=positions(Math.max(0,at-h)),b=positions(at),c=positions(Math.min(e.end,at+h));
  const d=(x,y)=>Math.hypot(x.x-y.x,x.z-y.z);
  const maxGap=Math.max(...pre.map((p,i)=>d(p,post[i])));
  const velocity=a.map((p,i)=>({i,before:[(b[i].x-p.x)/h,(b[i].z-p.z)/h],after:[(c[i].x-b[i].x)/h,(c[i].z-b[i].z)/h]})).map(p=>({...p,jump:Math.hypot(p.after[0]-p.before[0],p.after[1]-p.before[1])})).sort((a,b)=>b.jump-a.jump);
  return {at,maxGap,velocity};
 };
 return {scenario:s[0],cover:s[5],seed:seedPlay,selection:selected,continuation:continuationReceipt,record:{i:e.i,type:e.type,result:e.result,gain:e.gain,score:e.score,epa:e.epa?.value,release:e.release,catchAt:e.catchAt??null,end:e.end,reason:e.deadReason,pickDef:e.pickDef??null},release:check(e.release),arrival:check(e.catchAt),rows};
};
"""
if os.getenv('AUDIT_SYNC_REF')=='1':hook='startReferenceRequest=()=>{};\n'+hook
raw=Path(os.getenv('AUDIT_INDEX',str(root/'index.html'))).read_text();idx=raw.rindex('})();');html=raw[:idx]+hook+raw[idx:]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 receipts=[]
 for day in tuple(map(int,os.getenv('AUDIT_DAYS','22,23').split(','))):
  width=int(os.getenv('AUDIT_WIDTH','390')); c=b.new_context(viewport={'width':width,'height':844 if width==390 else 658},is_mobile=True,has_touch=True,device_scale_factor=2,service_workers='block')
  def route(q):
   if not q.request.url.startswith(base):return q.abort()
   f=urlsplit(q.request.url[len(base):]).path or 'index.html'
   try:q.fulfill(body=html if f=='index.html' else (root/f).read_bytes(),content_type=mimetypes.guess_type(f)[0] or 'application/octet-stream')
   except OSError:q.abort()
  c.route('**/*',route);p=c.new_page();err=[];p.on('pageerror',lambda e:err.append(str(e)))
  p.clock.set_fixed_time(datetime(2026,12,day,20,tzinfo=timezone.utc));p.goto(base,wait_until='domcontentloaded');p.locator('#navdaily').tap()
  targets=['COMPLETE','INTERCEPTION','COMPLETE','INCOMPLETE','INTERCEPTION'][:int(os.getenv('AUDIT_SNAPS','5'))]
  for j,target in enumerate(targets):
   p.wait_for_function("document.querySelector('#pg5').dataset.phase==='pre'")
   p.evaluate('armTransition',target);p.get_by_role('button',name='SNAP BALL',exact=True).tap()
   p.wait_for_function("document.querySelector('#pg5').dataset.phase==='post'",timeout=35000)
   x=p.evaluate('transitionAudit()');x['day']=day;x['snap']=j;x['desired']=target;assert not err,err;receipts.append(x)
   print(json.dumps({k:x[k] for k in ['day','snap','desired','scenario','record','continuation']}),flush=True)
   Path(os.getenv('AUDIT_OUTPUT','/tmp/live-transition-audit.json')).write_text(json.dumps(receipts))
   if j<len(targets)-1:p.get_by_role('button',name='NEXT SNAP',exact=True).tap()
  c.close()
 b.close()
