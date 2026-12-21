"""Match a live Coach drive across standard, indexed 3D and failed 3D."""
import json, mimetypes, os, sys
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
BASE = 'https://pab55.github.io/Pocket-General-/'
HOOK = """
let auditedCall='', rolled=false, sent=false, backends=new Set(), faultArmed=false, beforeFault=null, afterFault=null;
const auditDraw=draw,auditFootball=drawFootball;
let visualBall=null;
drawFootball=function(x,y,r,angle,spin,contrast){if(phase==='flight')visualBall={x,y,r,angle,contrast}; return auditFootball(x,y,r,angle,spin,contrast);};
function visualReceipt(){return {ball:visualBall,cameraLow,t,backend:performanceBackend(),reduced:engine2ReducedMotion.matches};}
draw=function(){
  visualBall=null;
 const rv=auditDraw();
 if(phase==='flight'&&beforeFault&&engine2PreviewDisabled&&!afterFault){
  if(Math.abs(t-beforeFault.t)>1e-8){
   const observed=t;
   try{t=beforeFault.t;visualBall=null;auditDraw();afterFault=visualReceipt();}
   finally{t=observed;visualBall=null;auditDraw();}
  }else afterFault=visualReceipt();
 }
 if(['live','flight','yac','scramble'].includes(phase))backends.add(performanceBackend());
 if(phase==='flight'&&flight&&t-flight.release>=.32&&auditedCall==='pocket'&&!faultArmed&&engine2FrameActive){
  const fault=new URLSearchParams(location.search).get('auditFault');
  if(fault==='mid-mesh'||fault==='mid-context'){
   faultArmed=true;beforeFault=visualReceipt();
   if(fault==='mid-mesh'){
    window.PGEngine2Players3D.buildFaces=()=>{
     window.auditMeshFaults=(window.auditMeshFaults||0)+1;
     throw Error('Injected in-flight mesh failure');
    };
   }else{
    const gl=gpuLayers.canvas.getContext('webgl2')??gpuLayers.canvas.getContext('webgl');
    const lose=gl?.getExtension('WEBGL_lose_context');
    if(!lose)throw Error('Missing WebGL context-loss extension');
    window.auditMeshFaults=1;lose.loseContext();
   }
  }
 }
 if(auditedCall==='rollout'&&!rolled&&phase==='live'&&!physicsPending&&t>=.55){
  rolled=true;
  queueMicrotask(()=>{if(phase!=='live')return;t=.55;
   $('vactions').querySelector('[data-qb-move="1"]').click();
  });
 }
 if(auditedCall!=='run'&&!sent&&phase==='live'&&!physicsPending&&t>=1.10){
  sent=true;
  queueMicrotask(()=>{if(phase!=='live')return;t=1.10;playbackStamp=performance.now()+1000;
   const i=readProgression().find(j=>availableReceiver(j,1.10));
   if(i===undefined)throw Error('No receiver at fixed release');
   choose(i);$('vadjust').querySelector('[data-trajectory=touch]').click();
  });
 }
 return rv;
};
window.armCoachAudit=call=>{auditedCall=call;rolled=sent=false;backends.clear();};
window.coachAudit=()=>{
 const e=record;
 return {phase, settled:!preShift, backends:[...backends], backend:performanceBackend(),disabled:engine2PreviewDisabled,
  indexed:useIndexedMesh,presented:engine2PresentedThisSnap,beforeFault,afterFault, errors:window.auditMeshFaults||0,status:$('vengine2fallback')?.textContent||'',
  play:{concept:s[0],cover:s[5],seed:seedPlay,spot:s[3],need:s[2],down:s[1],n,
   i:e?.i,result:e?.result,reason:e?.deadReason,end:e?.end,gain:e?.gain,release:e?.release,
   mesh:e?.catchAt,roll:e?.rollVisual,contact:e?.passContact,score:e?.score,epa:e?.epa?.value,
   stats:JSON.parse(JSON.stringify(sessionStats)),rating:$('vpassrating').textContent}};
};
"""
FAULT = """
window.PGEngine2Players3D.buildFaces=()=>{
 window.auditMeshFaults=(window.auditMeshFaults||0)+1;
 throw Error('Injected preview mesh failure');
};
"""


def audit(browser, width, renderer):
    h = 844 if width == 390 else 658
    c = browser.new_context(viewport={'width':width,'height':h},is_mobile=True,has_touch=True,device_scale_factor=2,service_workers='block')
    raw = (ROOT/'index.html').read_text()
    i = raw.rindex('})();')
    html = raw[:i]+HOOK+raw[i:]

    def route(q):
        if not q.request.url.startswith(BASE):
            return q.abort()
        f = urlsplit(q.request.url[len(BASE):]).path or 'index.html'
        try:
            body = html if f=='index.html' else (ROOT/f).read_bytes()
            if f=='engine/engine2-players3d.js' and renderer=='fault':
                body += FAULT.encode()
            q.fulfill(status=200,body=body,content_type=mimetypes.guess_type(f)[0] or 'application/octet-stream')
        except OSError:
            q.abort()

    if renderer=='no-gpu':
        c.add_init_script("""
const getContext=HTMLCanvasElement.prototype.getContext;
HTMLCanvasElement.prototype.getContext=function(kind,...args){
 return /webgl/i.test(kind) ? null : getContext.call(this,kind,...args);
};
""")
    c.route('**/*',route)
    p = c.new_page()
    if os.getenv('PG_REDUCED')=='1':
        p.emulate_media(reduced_motion='reduce')
    errors = []
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.clock.set_fixed_time(datetime(2026,12,20,18,tzinfo=timezone.utc))
    suffix = '&engine2surface=regular' if renderer=='standard' else '&engine2mesh=indexed'
    pacing=os.getenv('PG_PACING')=='1'
    p.goto(BASE+'?drive3d=1'+suffix+'&auditFault='+renderer+('&drivepacing=fixed' if pacing else ''),wait_until='networkidle')
    p.wait_for_function("document.querySelector('#vcoachrole').value==='both'")
    # WebKit may reject a shared WebGL surface before constructing the mesh.
    # Assert the resulting backend instead of calling that path a 3D test.
    initial=p.evaluate('coachAudit()')
    no_webgl=initial['backend']=='canvas-all22' and initial['disabled']
    if renderer=='no-gpu':
        assert no_webgl,initial
    rows = []

    def button(label):
        return p.get_by_role('button',name=label,exact=True)

    if pacing:
        assert 'drivepacing=fixed' in p.get_by_role('link',name='Compare 3D renderer' if renderer=='standard' else 'Compare standard renderer').get_attribute('href')
        p.get_by_text('Drive pacing check',exact=True).tap()
        p.get_by_role('button',name='Read drive sample',exact=True).tap()
        assert 'No active renderer samples yet' in p.locator('#vengine2qualification').inner_text()
    for step,call in enumerate(['run','pocket','rollout']*(2 if pacing else 1)):
        p.wait_for_function("coachAudit().phase==='pre'&&coachAudit().settled")
        p.evaluate('armCoachAudit',call)
        if call=='run':
            for label in ['RUN BALL','ZONE','INSIDE ZONE','RIGHT']:
                button(label).tap()
        else:
            button('CALL PASS').tap()
            button('STICK' if call=='pocket' else 'FLOOD').tap()
            button('SNAP BALL').tap()
        button('TEACH TAPE').wait_for(timeout=25000)
        r=p.evaluate('coachAudit()')
        play=r['play']
        print(width,renderer,call,play['result'],play.get('roll'),r['backends'],flush=True)
        assert isinstance(play['epa'],(int,float)),r
        if renderer.startswith('mid-') and not no_webgl and call=='pocket':
            before,after=r['beforeFault'],r['afterFault']
            assert before and after and before['ball'] and after['ball'] and before['t']==after['t'],r
            print(json.dumps({'visual':renderer,'width':width,'before':before,'after':after}), flush=True)
            assert before['cameraLow']==after['cameraLow'] and before['ball']==after['ball'],(before,after)
            assert r['presented'] and before['reduced']==after['reduced']==(os.getenv('PG_REDUCED')=='1'),r
        if renderer.startswith('mid-') and call=='rollout':
            assert not r['presented'],r
        if call=='run':
            assert play['result']=='HANDOFF',r
        else:
            assert play['release']==1.10 and play['i']>=0,r
            assert bool(play.get('roll'))==(call=='rollout'),r
        failed=no_webgl or renderer=='fault' or renderer.startswith('mid-') and call!='run'
        if no_webgl:
            assert r['backends']==['canvas-all22'] and r['errors']==0,r
        elif renderer=='indexed' or renderer.startswith('mid-') and call=='run':
            assert r['backends']==['gpu-engine2-preview'] and not r['disabled'] and r['indexed'],r
        elif renderer.startswith('mid-'):
            recovered='canvas-all22' if renderer=='mid-context' else 'gpu-field'
            expected=['gpu-engine2-preview',recovered] if call=='pocket' else [recovered]
            assert r['backends']==expected,r
        else:
            assert r['backends'] and all(x in {'gpu-field','gpu-sprites','canvas-all22'} for x in r['backends']),r
        assert r['disabled']==failed and r['errors']==int(failed and not no_webgl),r
        assert r['status']==('3D preview unavailable. Continuing with the standard renderer.' if failed else ''),r
        button('TEACH TAPE').tap()
        p.wait_for_function("coachAudit().phase==='film'")
        film=p.evaluate('coachAudit()')
        assert film['backend'] in r['backends'] and film['play']==play and film['presented']==r['presented'],(film,r)
        assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
        p.locator('#vtapeskip').tap()
        rows.append(play)
        if pacing and step==2:
            button('Read drive sample').tap()
            report=p.locator('#vengine2qualification').inner_text()
            assert '3 completed same-renderer snaps' in report and 'Sample ready to compare' not in report,report
            button('Repeat matched drive').tap()
        elif call!='rollout':
            button('NEXT SNAP').tap()
    assert not errors,errors
    assert len({x['cover'] for x in rows})==3,rows
    if pacing:
        button('Read drive sample').tap()
        report=p.locator('#vengine2qualification').inner_text()
        assert 'Fixed 1.50× mobile' in report,report
        assert '6 completed same-renderer snaps' in report and 'Sample ready to compare' in report and 'p95' in report,report
        print(report,flush=True)
        button('Clear drive sample').tap()
        assert 'No active renderer samples yet' in p.locator('#vengine2qualification').inner_text()
        normal=c.new_page()
        normal.goto(BASE,wait_until='networkidle')
        assert not normal.get_by_text('Drive pacing check',exact=True).count()
        normal.close()
    c.close()
    print(json.dumps({'renderer':renderer,'width':width,'initial_backend':initial['backend'],
                      'startup_fallback_without_webgl':no_webgl}),flush=True)
    return rows


if __name__=='__main__':
    widths=[int(w) for w in sys.argv[1:]] or [390,320]
    with sync_playwright() as pw:
        browser_engine=os.getenv('PG_BROWSER','chromium')
        assert browser_engine in ('chromium','webkit'),browser_engine
        browser=pw.webkit.launch() if browser_engine=='webkit' else pw.chromium.launch(
            executable_path=os.environ['CHROMIUM_PATH'],
            args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        for width in widths:
            a,*arms=[audit(browser,width,r) for r in os.getenv('PG_RENDERERS','standard,indexed,fault,mid-mesh,mid-context').split(',')]
            assert all(a==b for b in arms), [(i,x,y) for b in arms for i,(x,y) in enumerate(zip(a,b)) if x!=y]
            print(json.dumps({'browser':browser_engine,'width':width,'snaps_per_renderer':len(a),'covers':[r['cover'] for r in a],
                'results':[r['result'] for r in a],'yards':[r['gain'] for r in a],
                'identical_physics_EPA_rating_grades':True,
                'receipts':[{k:r.get(k) for k in ('concept','cover','seed','result','gain','release','epa','score','rating')} for r in a]}))
        browser.close()
