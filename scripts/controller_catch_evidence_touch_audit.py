"""Physical touch event path: timing read-only instrumentation; no JS game actions."""
import json, mimetypes, os
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

base = 'https://pab55.github.io/Pocket-General-/'
src = Path(os.environ.get('AUDIT_ASSET_ROOT', Path(__file__).resolve().parents[1]))
raw = (src/'index.html').read_text()
i = raw.rindex('})();')
html = raw[:i] + '''
window.controllerEvidenceAudit=()=>{
 const e=record;
 const state={phase,t,limit,rolled:extended,settled:!preShift,physicsPending:!!physicsPending,
  reads:phase==='live'?ids.map((_,i)=>({i,gap:Math.min(...frameAt(t).cv.concat(frameAt(t).ru).map(d=>dist(d,frameAt(t).rx[i]))),available:availableReceiver(i,t)})):[],
  concept:s[0],coverage:s[5],seed:seedPlay,picked:pick};
 return e?{...state,release:e.release,i:e.i,type:e.type,result:e.result,reason:e.deadReason,releaseGap:e.releaseSeparation,
   attempt:e.catchAttempt??null,tip:e.passContact??null,tipRecovery:e.tipRecovery??null,roll:e.rollVisual??null,epa:e.epa,
   actualSeparation:e.actualSeparation,projectedGap:e.sep,offTarget:!!e.offTarget,explanation:actualPassExplanation(e),
   routineInputs:{pressure:e.pressure,depth:(e.intendedTarget??e.target)?.z,difficulty,tracking:!!scenarioInfo?.tracking,passStyle,
    rolloutActive:!!extended,rolloutModeled:scenarioInfo?.playerRollout===true,side,startedAt:ex},
   rating:gameRating(sessionStats)}:state;
};
''' + raw[i:]
def route(q):
    if not q.request.url.startswith(base): return q.abort()
    file = urlsplit(q.request.url[len(base):]).path or 'index.html'
    try:
        q.fulfill(body=html if file=='index.html' else (src/file).read_bytes(),
                  content_type=mimetypes.guess_type(file)[0] or 'application/octet-stream')
    except OSError: q.abort()
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--disable-gpu'])
    for width,day in [(390,18),(320,19),(390,21),(320,26)]:
        c=b.new_context(viewport={'width':width,'height':844 if width==390 else 658},is_mobile=True,has_touch=True,device_scale_factor=2,service_workers='block')
        c.route('**/*',route)
        p=c.new_page();p.set_default_timeout(15000);p.clock.set_fixed_time(datetime(2026,12,day,18,tzinfo=timezone.utc))
        errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
        p.goto(base,wait_until='networkidle');p.locator('#navdaily').tap()
        for snap in range(5):
            p.wait_for_function("controllerEvidenceAudit().phase==='pre'&&controllerEvidenceAudit().settled")
            p.get_by_role('button',name='SNAP BALL',exact=True).tap()
            p.wait_for_function("controllerEvidenceAudit().phase==='live'&&controllerEvidenceAudit().t>=.28")
            roll=snap in (1,3)
            if roll:
                p.get_by_role('button',name='Extend play: roll out of the pocket').tap()
                p.wait_for_function("controllerEvidenceAudit().rolled&&!controllerEvidenceAudit().physicsPending")
            # Observe separation and choose the most open receiver that can release.
            p.wait_for_function("controllerEvidenceAudit().t>=.82&&controllerEvidenceAudit().phase==='live'")
            s=p.evaluate('controllerEvidenceAudit()')
            read=max((r for r in s['reads'] if r['available']),key=lambda r:r['gap'])
            p.locator(f'#vtargets [data-receiver="{read["i"]}"]').tap()
            p.wait_for_function("controllerEvidenceAudit().phase==='choose'")
            style='touch' if (day+snap)%2==0 else 'lob'
            p.locator(f'#vactions [data-pass-style="{style}"]').tap()
            p.get_by_role('button',name='TEACH TAPE',exact=True).wait_for()
            report=p.evaluate('controllerEvidenceAudit()')
            assert report['i']==read['i'] and report['type']==style and isinstance(report['epa']['value'],(float,int)),report
            assert bool(report['roll'])==roll,report
            post=p.locator('#vquickreview .snap-coaching').text_content()
            p.get_by_role('button',name='Compare every throw',exact=True).tap()
            film=p.locator('#vfilmnotes').inner_text()
            labels=p.locator('#vfilmnotes .rollout-evidence').all_text_contents()
            p.get_by_role('button',name='RELEASE FRAME',exact=True).tap()
            assert abs(p.evaluate('controllerEvidenceAudit().t')-report['release'])<.001
            p.get_by_role('button',name='BACK TO GRADE',exact=True).tap()
            assert p.locator('#vquickreview .snap-coaching').text_content()==post
            print(json.dumps({'width':width,'day':day,'snap':snap,'observed':read,'record':report,'post':post,'film':film,'rolloutRows':labels}),flush=True)
            p.get_by_role('button',name='RESULTS' if snap==4 else 'NEXT SNAP',exact=True).tap()
        assert not errors,errors
        c.close()
    b.close()
