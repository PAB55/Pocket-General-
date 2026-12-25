"""Matched actual mobile-size Daily Five screen, baseline and candidate, real Touch/Freeze and Film."""
import json,mimetypes,os,sys
from datetime import datetime,timezone
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
base='https://pab55.github.io/Pocket-General-/';root=Path(__file__).resolve().parents[1]
old=Path(sys.argv[1]);hook="""
startReferenceRequest=()=>{cancelReferenceRequest();};
let auditAt=null,auditReady=false,captured=null,active=new Set();const drawOriginal=draw;
draw=function(){const out=drawOriginal();if(['live','flight','yac'].includes(phase))active.add(performanceBackend());
 if(auditAt!==null&&!auditReady&&phase==='live'&&!physicsPending&&t>=auditAt){auditReady=true;t=auditAt;playbackStamp=performance.now()+100000;captured=structuredClone(simulationInput());drawOriginal();}return out;
};
window.armScreen=at=>{auditAt=at;auditReady=false;active.clear();};
window.screenActual=()=>({mode,phase,t,release,pick,ready:auditReady,settled:!preShift,passStyle,seed:seedPlay,backend:performanceBackend(),active:[...active],input:captured,
 record:record&&{result:record.result,reason:record.deadReason,gain:record.gain,epa:record.epa?.value,score:record.score,type:record.type,i:record.i,release:record.release,catchAt:record.catchAt??null,catchAttempt:record.catchAttempt??null,contact:record.passContact??null},stats:structuredClone(sessionStats),rating:gameRating(sessionStats)});
"""
out=[]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
 for day,release,kind in json.loads(os.getenv('SCREEN_AUDIT_CASES','[[16,1.25,"lob"]]')):
  for width,three in json.loads(os.getenv('SCREEN_AUDIT_VIEWS','[[320,false],[390,false],[390,true]]')):
   paired=[]
   for label,src in [('baseline',old),('candidate',root)]:
    raw=(src/'index.html').read_text();pidx=raw.rindex('})();');html=raw[:pidx]+hook+raw[pidx:]
    ctx=b.new_context(viewport={'width':width,'height':658 if width==320 else 844},is_mobile=True,has_touch=True,device_scale_factor=2,service_workers='block')
    def route(q):
     if not q.request.url.startswith(base):return q.abort()
     f=urlsplit(q.request.url[len(base):]).path or 'index.html'
     try:q.fulfill(body=html if f=='index.html' else (src/f).read_bytes(),content_type=mimetypes.guess_type(f)[0] or 'application/octet-stream')
     except OSError:q.abort()
    ctx.route('**/*',route);p=ctx.new_page();err=[];p.on('pageerror',lambda e:err.append(str(e)));p.clock.set_fixed_time(datetime(2026,12,day,20,tzinfo=timezone.utc))
    p.goto(base+('?engine2=1&engine2surface=shared&engine2mesh=packed' if three else ''),wait_until='domcontentloaded')
    p.locator('#navdaily').tap()
    button=lambda n:p.get_by_role('button',name=n,exact=True)
    p.wait_for_function("screenActual().phase==='pre'&&screenActual().mode==='daily'&&screenActual().settled")
    menu=p.locator('#vplaymenu')
    if menu.get_attribute('aria-expanded')=='false':menu.tap()
    button('PROTECTION').tap();button('RB SCREEN').tap();p.wait_for_function('screenActual().settled')
    assert p.evaluate('screenActual().passStyle')=='screen'
    if three:p.wait_for_function("screenActual().backend==='gpu-engine2-preview'",timeout=30000)
    p.evaluate('armScreen',release);button('SNAP BALL').tap()
    p.wait_for_function("screenActual().ready&&screenActual().phase==='live'",timeout=30000)
    p.locator('#vtargets [data-receiver="4"]').tap()
    chosen=p.evaluate('screenActual()');assert chosen['phase']=='choose' and chosen['pick']==4 and chosen['t']==release,chosen
    p.wait_for_timeout(100);assert p.evaluate('screenActual().t')==release
    p.locator('#vactions [data-pass-style='+kind+']').tap()
    button('TEACH TAPE').wait_for(timeout=45000)
    result=p.evaluate('screenActual()');assert result['phase']=='post' and result['record']['release']==release and result['record']['i']==4 and result['record']['type']==kind,result
    assert isinstance(result['record']['epa'],(int,float)),result
    if three:assert result['active']==['gpu-engine2-preview'],result['active']
    else:assert result['active']==['gpu-field'],result['active']
    button('Compare every throw').tap();assert p.get_by_role('region',name='Every throw at your release').locator('button[data-pass-type]').count()==15
    button('BACK TO GRADE').tap();assert p.evaluate('screenActual()')['record']==result['record']
    assert not err,err
    paired.append(result);out.append({'day':day,'width':width,'three':three,'label':label,**result})
    print(json.dumps({'day':day,'width':width,'three':three,'label':label,'backend':result['active'],'record':result['record']}),flush=True)
    Path(os.environ['AUDIT_OUTPUT']).write_text(json.dumps(out));ctx.close()
   assert paired[0]['input']==paired[1]['input'],'Release state differs'
   assert paired[0]['record']['result']=='INCOMPLETE' and paired[1]['record']['result']=='COMPLETE',(paired[0]['record'],paired[1]['record'])
 b.close()
