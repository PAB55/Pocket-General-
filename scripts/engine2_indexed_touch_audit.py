"""Exercise real browser touch input through the live-shaped Indexed 3D drive."""
import json
import mimetypes
import os
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
base = 'https://pab55.github.io/Pocket-General-/'
raw = (root / 'index.html').read_text()
i = raw.rindex('})();')
# Observe events and existing state only. No seeded actions, timing overrides or physics stubs.
source = raw[:i] + """
const indexedTouchEvents=[];
document.addEventListener('pointerdown',e=>{
 const b=e.target.closest?.('button');
 if(e.isTrusted&&e.pointerType==='touch'&&b)indexedTouchEvents.push([b.textContent.trim(),b.getAttribute('aria-label'),phase]);
},true);
window.indexedTouchAudit=()=>({
 phase,settled:!preShift,mode,cover:s?.[5],indexed:useIndexedMesh,rendered:engine2FrameActive,
 extended,side,pick,loading:!!physicsPending,t,rating:$('vpassrating').textContent,
 records:sessionStats.snaps,events:indexedTouchEvents.slice(),
 record:record&&{result:record.result,gain:record.gain,release:record.release,
  trajectory:record.type??null,runConcept:record.runConcept??null,roll:record.rollVisual??null,epa:record.epa?.value},
 saves:Object.fromEntries(Object.keys(localStorage).sort().map(k=>[k,localStorage.getItem(k)]))
});
""" + raw[i:]

def drive(browser,width,height,indexed):
    c = browser.new_context(viewport={'width':width,'height':height},has_touch=True,is_mobile=True,device_scale_factor=3,service_workers='block')
    def route(r):
        url = r.request.url
        if not url.startswith(base):
            return r.abort()
        path = urlsplit(url[len(base):]).path or 'index.html'
        if path.endswith(('.json','.csv','.gz')):
            return r.abort()
        try:
            body = source if path == 'index.html' else (root/path).read_bytes()
            r.fulfill(status=200,body=body,content_type=mimetypes.guess_type(path)[0] or 'application/octet-stream')
        except OSError:
            r.abort()
    c.route('**/*',route)
    p=c.new_page()
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    audit=lambda:p.evaluate('indexedTouchAudit()')
    tap=lambda name:p.get_by_role('button',name=name,exact=True).tap(timeout=8000)
    p.goto(base+'?drive3d=1'+('&engine2mesh=indexed' if indexed else ''),wait_until='domcontentloaded')
    p.wait_for_function("indexedTouchAudit().mode==='coach'&&indexedTouchAudit().rendered")
    assert audit()['indexed']==indexed
    assert p.get_by_role('region',name='Engine 2.0 drive comparison').count()==1
    report=[]
    for j,kind in enumerate(('handoff','pocket','rollout','sack')):
        p.wait_for_function("indexedTouchAudit().phase==='pre'&&indexedTouchAudit().settled")
        initial=audit()
        if kind=='handoff':
            for button in ('RUN BALL','ZONE','INSIDE ZONE','RIGHT'):
                tap(button)
        else:
            tap('SNAP BALL')
            p.wait_for_function("indexedTouchAudit().phase==='live'")
            if kind=='rollout':
                tap('Roll right')
                p.wait_for_function("indexedTouchAudit().extended&&indexedTouchAudit().side===1&&!indexedTouchAudit().loading")
            if kind in ('rollout','pocket'):
                p.locator('#vtargets [data-receiver="1"]').tap(timeout=3000)
                p.wait_for_function("indexedTouchAudit().pick===1&&indexedTouchAudit().phase==='live'")
                p.locator('#vadjust [data-trajectory="touch"]').tap(timeout=3000)
        p.wait_for_function("indexedTouchAudit().phase==='post'",timeout=25000)
        finished=audit()
        r=finished['record'];clicks=finished['events'][len(initial['events']):]
        assert finished['records']==j+1 and isinstance(r['epa'],(int,float)),finished
        assert finished['rendered'],finished
        if kind=='handoff':
            assert r['result']=='HANDOFF' and r['runConcept']=='INSIDE ZONE RIGHT' and [e[0] for e in clicks][:4]==['RUN BALL','ZONE','INSIDE ZONE','RIGHT'],finished
        if kind=='sack':
            assert r['result']=='SACK',finished
        if kind in ('pocket','rollout'):
            assert isinstance(r['release'],(int,float)) and r['release']>0 and r['trajectory']=='touch',finished
            assert bool(r['roll'])==(kind=='rollout'),finished
            if r['roll']:
                assert r['roll']['dir']==1 and r['roll']['at']<r['release'],finished
            tap('TEACH TAPE')
            p.locator('#vtapeadvanced').tap()
            scrub=p.locator('#vscrub')
            assert scrub.is_visible()
            tap('BACK TO GRADE')
            after=audit()
            assert (after['record'],after['records'],after['rating'],after['saves'])==(r,finished['records'],finished['rating'],finished['saves'])
        report.append({'kind':kind,'coverage':initial['cover'],'record':r,'trustedTouches':clicks})
        if j<3:
            tap('NEXT SNAP')
    assert [x['coverage'] for x in report]==['Cover 3','Cover 1','Cover 2','Cover 4'],report
    assert not errors,errors
    c.close()
    return report

with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    for w,h in ((390,844),(320,658)):
        for variant in [False,True] if w==390 else [True,False]:
            print(json.dumps(dict(width=w,indexed=variant,drive=drive(b,w,h,variant))),flush=True)
    b.close()
