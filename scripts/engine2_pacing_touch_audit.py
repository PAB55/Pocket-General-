"""Verify release-baseline versus opt-in pacing only with live Coach controls."""
import json, mimetypes, os
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

BASE = 'https://pab55.github.io/Pocket-General-/'
HOOK = """
let call='', rolled=false, sent=false, observed=new Set();
const baseDraw=draw;
draw=function(){
 const rv=baseDraw();
 if(['live','flight','yac','scramble'].includes(phase))observed.add(performanceBackend());
 if(call==='rollout'&&!rolled&&phase==='live'&&!physicsPending&&t>=.55){
  rolled=true;
  queueMicrotask(()=>{if(phase!=='live')return;t=.55;$('vactions').querySelector('[data-qb-move="1"]').click();});
 }
 if(call!=='run'&&!sent&&phase==='live'&&!physicsPending&&t>=1.10){
  sent=true;
  queueMicrotask(()=>{if(phase!=='live')return;t=1.10;playbackStamp=performance.now()+1000;
   const i=readProgression().find(j=>availableReceiver(j,1.10));
   if(i===undefined)throw Error('No receiver at fixed release');
   choose(i);$('vadjust').querySelector('[data-trajectory=touch]').click();
  });
 }
 return rv;
};
window.armPacingCase=name=>{call=name;rolled=sent=false;observed.clear();};
window.pacingAudit=()=>{
 const e=record;
 return {phase,settled:!preShift,active:[...observed],backend:performanceBackend(),cap:liveResolutionCap(mobileGame(),mobileDensityCap,liveResolution),
  pref:localStorage.getItem('pg-live-resolution-v1'),
  play:{concept:s[0],cover:s[5],seed:seedPlay,spot:s[3],need:s[2],down:s[1],n,
   i:e?.i,result:e?.result,reason:e?.deadReason,end:e?.end,gain:e?.gain,release:e?.release,
   mesh:e?.catchAt,roll:e?.rollVisual,contact:e?.passContact,score:e?.score,epa:e?.epa?.value,
   stats:JSON.parse(JSON.stringify(sessionStats)),rating:$('vpassrating').textContent}};
};
"""

def create(browser, root, search):
    raw=(root/'index.html').read_text()
    pos=raw.rindex('})();')
    html=raw[:pos]+HOOK+raw[pos:]
    context=browser.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,device_scale_factor=2,service_workers='block')
    def route(q):
        if not q.request.url.startswith(BASE):
            return q.abort()
        f=urlsplit(q.request.url[len(BASE):]).path or 'index.html'
        try:
            q.fulfill(status=200,body=html if f=='index.html' else (root/f).read_bytes(),
                      content_type=mimetypes.guess_type(f)[0] or 'application/octet-stream')
        except OSError:
            q.abort()
    # This particular regression deliberately exercises continuous timing; it is no longer forced by the drive URL.
    context.add_init_script("localStorage.setItem('pg-throw-timing-v1',JSON.stringify({mode:'continuous'}))")
    context.route('**/*',route)
    p=context.new_page()
    p.clock.set_fixed_time(datetime(2026,12,20,18,tzinfo=timezone.utc))
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.goto(BASE+search,wait_until='networkidle')
    return context,p,errors


def audit(browser, root, renderer, candidate):
    suffix='engine2surface=regular' if renderer=='standard' else 'engine2mesh=indexed'
    context,p,errors=create(browser,root,'?drive3d=1&'+suffix+('&drivepacing=fixed' if candidate else ''))
    button=lambda label:p.get_by_role('button',name=label,exact=True)
    original_pref=p.evaluate('pacingAudit().pref')
    if candidate:
        assert p.evaluate('pacingAudit().cap')==1.5
        p.get_by_text('Drive pacing check',exact=True).tap()
        button('Read drive sample').tap()
        assert 'No active renderer samples yet' in p.locator('#vengine2qualification').inner_text()
        assert 'drivepacing=fixed' in p.get_by_role('link',name='Compare full-team 3D renderer' if renderer=='standard' else 'Compare standard renderer').get_attribute('href')
    else:
        assert not p.get_by_text('Drive pacing check',exact=True).count()
    rows=[]
    for step,call in enumerate(['run','pocket','rollout']*(2 if candidate else 1)):
        p.wait_for_function("pacingAudit().phase==='pre'&&pacingAudit().settled")
        p.evaluate('armPacingCase',call)
        if call=='run':
            for label in ['RUN BALL','ZONE','INSIDE ZONE','RIGHT']:
                button(label).tap()
            # Older comparison builds snapped immediately; current Coach stages the call.
            if button('SNAP BALL').is_visible():button('SNAP BALL').tap()
        else:
            button('CALL PASS').tap()
            button('STICK' if call=='pocket' else 'FLOOD').tap()
            button('SNAP BALL').tap()
        button('TEACH TAPE').wait_for(timeout=25000)
        state=p.evaluate('pacingAudit()')
        key='gpu-field' if renderer=='standard' else 'gpu-engine2-preview'
        assert state['active']==[key],state
        play=state['play']
        assert isinstance(play['epa'],(int,float)),play
        if call=='run':
            assert play['result']=='HANDOFF',play
        else:
            assert play['release']==1.1 and play['i']>=0 and bool(play.get('roll'))==(call=='rollout'),play
        rows.append(play)
        button('TEACH TAPE').tap()
        p.wait_for_function("pacingAudit().phase==='film'")
        assert p.evaluate('pacingAudit().play')==play
        p.locator('#vtapeskip').tap()
        print(candidate,renderer,step,call,play['result'],state['active'],flush=True)
        if candidate and step==2:
            button('Read drive sample').tap()
            report=p.locator('#vengine2qualification').inner_text()
            assert '3 completed same-renderer snaps' in report and 'Sample ready to compare' not in report,report
            button('Repeat matched drive').tap()
        elif call!='rollout':
            button('NEXT SNAP').tap()
    if candidate:
        button('Read drive sample').tap()
        report=p.locator('#vengine2qualification').inner_text()
        assert key+' 585×527: 6 completed same-renderer snaps' in report and 'Sample ready to compare' in report and 'p95 ' in report and '>50 ms ' in report,report
        assert 'not a device pass' in report and p.evaluate('pacingAudit().pref')==original_pref,report
        print(report,flush=True)
        button('Clear drive sample').tap()
        assert 'No active renderer samples yet' in p.locator('#vengine2qualification').inner_text()
    assert p.evaluate('document.documentElement.scrollWidth<=innerWidth') and not errors,errors
    context.close()
    return rows


if __name__=='__main__':
    import sys
    baseline=Path(sys.argv[1])
    candidate=Path(__file__).resolve().parents[1]
    with sync_playwright() as pw:
        engine=os.getenv('PG_BROWSER','chromium')
        browser=pw.webkit.launch() if engine=='webkit' else pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],
            args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        regular=[]
        for root,q in [(baseline,''),(candidate,''),(candidate,'?drivepacing=fixed')]:
            c,p,errors=create(browser,root,q)
            assert not errors and not p.get_by_text('Drive pacing check',exact=True).count()
            regular.append(p.evaluate('({cap:pacingAudit().cap,preference:pacingAudit().pref})'))
            c.close()
        assert regular[0]==regular[1]==regular[2],regular
        for renderer in os.getenv('PG_RENDERERS','standard,indexed').split(','):
            a=audit(browser,baseline,renderer,False)
            b=audit(browser,candidate,renderer,True)
            assert a==b[:3]==b[3:],[(x,y) for x,y in zip(a,b) if x!=y]
        print(json.dumps({'browser':engine,'regular':regular[0],'physics_EPA_grade_rating_equal':True,'renderer':os.getenv('PG_RENDERERS','standard,indexed')}))
        browser.close()
