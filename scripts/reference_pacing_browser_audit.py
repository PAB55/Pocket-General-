import json,mimetypes,os,statistics,re
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
BASE='https://pab55.github.io/Pocket-General-/'
src=Path(os.environ.get('PG_REPO_ROOT',Path(__file__).resolve().parents[1])).resolve()
raw=(src/'index.html').read_text()
hook="""
let refTrace=[],currentAudit=null,released=false;
const realRef=startReferenceRequest;
startReferenceRequest=function(...args){
 const a=currentAudit,p=performance.now();
 try{return realRef(...args);}finally{if(a)a.ref.push([p-a.started,performance.now()-p]);}
};
const realDraw=draw;
draw=function(){
 const a=currentAudit,p=performance.now();
 try{return realDraw();}finally{
 if(a&&['live','flight','yac','scramble'].includes(phase)){
 a.draws.push([p-a.started,performance.now()-p,phase,t]);
 if(!released&&phase==='live'&&t>=1.34){released=true;queueMicrotask(()=>{if(phase==='live'){t=1.34;choose(1);if(phase==='choose')throwPassForTest();}});}
 }}
};
function throwPassForTest(){
 const target=document.querySelector('#vactions [data-pass-style=touch]');
 if(target)target.click();
}
window.pgTakeTiming=()=>currentAudit;
window.pgStartTiming=()=>{currentAudit={started:performance.now(),draws:[],ref:[]};released=false;};
window.pgOutcome=()=>({phase,done:sessionStats.snaps,outcome:record?.result,gain:record?.gain,epa:record?.epa?.value,rating:record?.score,benchmark:record?.benchmark?.best?.decisionValue,report:window.PGPerf?.snapshot()});
"""
def with_probe(arm):
 data=raw
 if arm=='deferred':
  assert data.count('startReferenceRequest();if(pendingHistoricalKey)')==1
  # Inputs are captured on the snap. The worker gets the exact saved trajectory after one paint.
  data=data.replace('startReferenceRequest();if(pendingHistoricalKey)',"""scheduleReferenceAfterPaint();if(pendingHistoricalKey)""")
  data=data.replace('function startReferenceRequest(){','''function scheduleReferenceAfterPaint(){
 const snapshot=benchmarkSnapshot,input={...simulationInput(),reviewEP:snapEPTable?[...snapEPTable]:null,reviewClock:gameBoard?{...gameBoard}:null,reviewClockPolicy:clockPolicy};
 if(calledRun||typeof Worker==='undefined')return;
 requestAnimationFrame(()=>setTimeout(()=>{if(benchmarkSnapshot===snapshot)startReferenceRequest(input,snapshot);},0));
}
function startReferenceRequest(capturedInput=null,capturedSnapshot=null){''')
  data=data.replace('const snapshot=benchmarkSnapshot,request=', 'const snapshot=capturedSnapshot??benchmarkSnapshot,request=')
  data=data.replace('const input={...simulationInput(),reviewEP:snapEPTable?[...snapEPTable]:null,reviewClock:gameBoard?{...gameBoard}:null,reviewClockPolicy:clockPolicy},timeline=packLiveTimeline();','const input=capturedInput??{...simulationInput(),reviewEP:snapEPTable?[...snapEPTable]:null,reviewClock:gameBoard?{...gameBoard}:null,reviewClockPolicy:clockPolicy},timeline=packLiveTimeline(snapshot.sim);')
 a=data.rindex('})();')
 return data[:a]+hook+data[a:]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-renderer-backgrounding'])
 for width,height in [(320,658),(390,844)]:
  for arm in (('baseline','deferred') if width==320 else ('deferred','baseline')):
   html=with_probe(arm)
   ctx=b.new_context(viewport={'width':width,'height':height},device_scale_factor=3,is_mobile=True,has_touch=True,service_workers='block')
   def route(r):
    if not r.request.url.startswith(BASE):return r.abort()
    name=urlsplit(r.request.url[len(BASE):]).path or 'index.html'
    try:r.fulfill(status=200,body=html if name=='index.html' else (src/name).read_bytes(),content_type=mimetypes.guess_type(name)[0] or 'application/octet-stream')
    except OSError:r.abort()
   ctx.route('**/*',route)
   p=ctx.new_page();errs=[];p.on('pageerror',lambda e:errs.append(str(e)))
   p.goto(BASE,wait_until='domcontentloaded')
   cdp=ctx.new_cdp_session(p);cdp.send('Emulation.setCPUThrottlingRate',{'rate':3})
   def action(s):return p.locator('#vactions').get_by_role('button',name=s,exact=True)
   for j in range(1,6):
    p.evaluate('pgStartTiming()')
    # Add actual onClick capture as zero, rather than including Playwright touch dispatch.
    p.locator('#vactions').evaluate("(x)=>x.addEventListener('click',()=>pgTakeTiming().started=performance.now(),{capture:true,once:true})")
    action('SNAP BALL').tap(timeout=15000)
    p.wait_for_function("i=>pgOutcome().phase==='post'&&pgOutcome().done===i",arg=j,timeout=30000)
    result=p.evaluate('pgOutcome()'); d=p.evaluate('pgTakeTiming()')
    assert not errs,errs
    assert result['outcome'] is not None and isinstance(result['epa'],(int,float)),result
    assert len(d['ref'])==1 and len(d['draws'])>=10,d
    print(json.dumps({'arm':arm,'width':width,'snap':j,'result':result,'timing':d}),flush=True)
    if j<5:action('NEXT SNAP').tap(timeout=15000)
   ctx.close()
 b.close()
