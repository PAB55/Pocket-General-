"""Run: python scripts/live_frame_chrome_touch_audit.py chromium|webkit BASELINE_CHECKOUT.

Requires Playwright and CHROMIUM_PATH for the Chromium run. Phone-sized browser
contexts and an intentionally repeated render are not a native FPS benchmark.
"""
import os,json,mimetypes,sys
from pathlib import Path
from datetime import datetime,timezone
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
base='https://pab55.github.io/Pocket-General-/'
hook="""
let shot=false,probe=null;
const chromeIds=['vclock','vfieldrange','vtag'];
function checkFrameChrome(){
 hudStamp=-Infinity;drawFrame(); // Establish this exact phase and timestamp before observing.
 const els=chromeIds.map($), canvases=[gpuLayers?.canvas,gpuLayers?.overlay].filter(Boolean);
 const nodes=els.concat(canvases),mo=new MutationObserver(()=>{});
 for(const node of nodes)mo.observe(node,{attributes:true,childList:true,attributeFilter:['style','hidden']});
 for(let i=0;i<12;i++){hudStamp=-Infinity;drawFrame();}
 const records=mo.takeRecords();mo.disconnect();
 return {n:records.length,changed:records.reduce((r,m)=>(r[m.target.id||m.attributeName]=(r[m.target.id||m.attributeName]||0)+1,r),{}),
         values:els.map(x=>[x.textContent,x.style.color]),backend:performanceBackend(),pixels:[cv.width,cv.height]};
}
const actualDraw=draw;
draw=function(){
 const r=actualDraw();
 if(phase==='live'&&!shot&&t>=.90){
  shot=true;if(!probe)probe=checkFrameChrome();queueMicrotask(()=>{
   if(phase!=='live')return;
   t=.90;playbackStamp=performance.now()+1000;choose(1);
   document.querySelector('#vactions [data-pass-style=touch]')?.click();
  });
 }
 return r;
};
window.frameChrome=()=>probe;
window.armSnap=()=>{shot=false;};
window.paceState=()=>({phase,mode,n,settled:!preShift,cap:mobileDensityCap,w:cv.width,h:cv.height,setting:liveResolution,
 old:localStorage.getItem('pg-live-resolution-v1'),layout:$('vliveui').value,camera:helmet,backend:performanceBackend(),
 scenario:s[0],coverage:s[5],id:scenarioInfo.id,seed:seedPlay,stats:{snaps:sessionStats.snaps,attempts:sessionStats.attempts,epaCount:sessionStats.epaCount,epaSum:sessionStats.epaSum},
 result:record?{r:record.result,gain:record.gain,time:record.release,epa:record.epa?.value,score:record.score}:null});
window.seedSlowCadence=()=>{
 cadenceSample=newCadenceSample();
 for(let i=0;i<50;i++)sampleLiveCadence(cadenceSample,i*41,'live','gpu-field:'+cv.width+'×'+cv.height);
};
"""

e=sys.argv[1];w=390 if e=='chromium' else 320;h=844 if w==390 else 658
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']) if e=='chromium' else pw.webkit.launch()
    arms={};chrome={}
    for flag in (0,1):
        src=Path(__file__).resolve().parents[1] if flag else Path(sys.argv[2]).resolve()
        raw=(src/'index.html').read_text()
        i=raw.rindex('})();');html=raw[:i]+hook+raw[i:]
        c=b.new_context(viewport={'width':w,'height':h},is_mobile=True,has_touch=True,device_scale_factor=3,service_workers='block')
        def route(q):
            if not q.request.url.startswith(base): return q.abort()
            f=urlsplit(q.request.url[len(base):]).path or 'index.html'
            if f.endswith((".json",".csv",".gz")):return q.abort()
            try:q.fulfill(status=200,body=html if f=='index.html' else (src/f).read_bytes(),content_type=mimetypes.guess_type(f)[0] or 'application/octet-stream')
            except OSError:q.abort()
        c.route('**/*',route);p=c.new_page();errors=[];p.on('pageerror',lambda err:errors.append(str(err)))
        p.clock.set_fixed_time(datetime(2026,12,17,23,0,tzinfo=timezone.utc))
        p.goto(base+'?livepacing=1',wait_until='domcontentloaded')
        p.locator('#navdaily').tap()
        p.wait_for_function("paceState().mode==='daily'&&paceState().phase==='pre'")
        sizes=[];rows=[]
        v=lambda:p.evaluate('paceState()')
        for j in range(5):
            p.wait_for_function("paceState().settled")
            before=v();sizes.append([before['cap'],before['w'],before['h']])
            assert before['setting']=='paced' and before['old'] is None
            assert before['mode']=='daily' and not before['camera']
            p.evaluate('armSnap()')
            p.get_by_role('button',name='SNAP BALL',exact=True).tap()
            p.get_by_role('button',name='TEACH TAPE',exact=True).wait_for(timeout=25000)
            after=v();assert after['stats']['snaps']==j+1 and after['stats']['attempts']==j+1,(e,flag,j,after)
            assert after['result']['time']==.9 and isinstance(after['result']['epa'],(int,float)),after
            rows.append([before['scenario'],before['coverage'],before['id'],before['seed'],after['result'],after['stats']])
            if j==0:
                p.get_by_role('button',name='TEACH TAPE',exact=True).tap()
                for k in range(3):p.locator('#vtapenext').tap()
                p.locator('#vtapeadvanced').tap()
                assert p.get_by_role('region',name='Every throw at your release').locator('button[data-pass-type]').count()==15
                p.get_by_role('button',name='BACK TO GRADE',exact=True).tap()
            if j<2:p.evaluate('seedSlowCadence()')
            p.get_by_role('button',name=('RESULTS' if j==4 else 'NEXT SNAP'),exact=True).tap()
        assert v()['phase']=='done' and not errors,errors
        if flag:assert sizes[0][0]==sizes[1][0]==2 and sizes[2][0]==1.75 and sizes[2][1]<sizes[1][1],sizes
        chrome[flag]=p.evaluate('frameChrome()'); print('HUD',flag,json.dumps(chrome[flag]),flush=True)
        arms[flag]=rows
        print(json.dumps({'engine':e,'size':[w,h],'candidate':bool(flag),'sizes':sizes,'rows':rows}),flush=True)
        c.close()
    assert chrome[0]['n']>=36 and chrome[1]['n']==0,chrome
    for field in ('values','backend','pixels'):assert chrome[0][field]==chrome[1][field],chrome
    assert arms[0]==arms[1],arms
    print(e,'exact Daily Five five-snap parity; Film Room and result screen reached',flush=True)
    b.close()
