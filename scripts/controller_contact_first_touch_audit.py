"""Physical touch event path: timing read-only instrumentation; no JS game actions."""
import json, mimetypes, os, re
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

base = 'https://pab55.github.io/Pocket-General-/'
src = Path(os.environ.get('AUDIT_ASSET_ROOT', Path(__file__).resolve().parents[1]))
raw = (src/'index.html').read_text()
prior_src = (Path(os.environ['AUDIT_BASELINE_ROOT'])/'index.html').read_text()
prior = re.search(r'^function dailyPlayReveal\(r,e\)\{.*?^\}',prior_src,re.M|re.S).group(0)
prior = prior.replace('function dailyPlayReveal', 'function oldDailyPlayReveal',1)
i = raw.rindex('})();')
html = raw[:i] + prior + '''
window.compareActualReveal=()=>{
 const snapshot=captureSnapReview(record);
 return [oldDailyPlayReveal(snapshot,record),dailyPlayReveal(snapshot,record)];
};

let evidenceFrame=null,lastTry=-1;
const drawBattedAudit=draw;
draw=function(){
 const result=drawBattedAudit();
 if(phase==='live'&&!physicsPending&&!evidenceFrame&&t>.48&&t<2.2&&t-lastTry>.045){
  lastTry=t;
  for(let i=0;i<ids.length&&!evidenceFrame;i++)if(availableReceiver(i,t))for(const type of ['touch','lob','bullet']){
   const f=resolvePassFlight({...evaluate(i,type,t),captureCatchAttempt:true});
   if(f.result==='INCOMPLETE'&&f.passContact?.kind==='tip'&&f.offTarget&&!f.catchAttempt){
    evidenceFrame={i,type,t};queueMicrotask(()=>cancelAnimationFrame(raf));break;
   }
  }
 }
 return result;
};
window.auditResetBatted=()=>{evidenceFrame=null;lastTry=-1;};
window.auditBattedCandidate=()=>evidenceFrame;
window.controllerEvidenceAudit=()=>{
 const e=record;
 const state={phase,t,limit,rolled:extended,settled:!preShift,physicsPending:!!physicsPending,
  reads:phase==='live'?ids.map((_,i)=>({i,gap:Math.min(...frameAt(t).cv.concat(frameAt(t).ru).map(d=>dist(d,frameAt(t).rx[i]))),available:availableReceiver(i,t)})):[],
  concept:s[0],coverage:s[5],seed:seedPlay,picked:pick};
 return e?{...state,release:e.release,i:e.i,type:e.type,result:e.result,reason:e.deadReason,releaseGap:e.releaseSeparation,
   attempt:e.catchAttempt??null,tip:e.passContact??null,tipRecovery:e.tipRecovery??null,roll:e.rollVisual??null,epa:e.epa,
   actualSeparation:e.actualSeparation,projectedGap:e.sep,offTarget:!!e.offTarget,explanation:actualPassExplanation(e),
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
    for width,day in [(390,17),(320,20)]:
        c=b.new_context(viewport={'width':width,'height':844 if width==390 else 658},is_mobile=True,has_touch=True,device_scale_factor=2,service_workers='block')
        c.route('**/*',route)
        p=c.new_page();p.set_default_timeout(15000);p.clock.set_fixed_time(datetime(2026,12,day,18,tzinfo=timezone.utc))
        errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
        p.goto(base,wait_until='networkidle');p.locator('#navdaily').tap()
        covered=False
        for snap in range(5):
            p.wait_for_function("controllerEvidenceAudit().phase==='pre'&&controllerEvidenceAudit().settled")
            p.evaluate('auditResetBatted()')
            p.get_by_role('button',name='SNAP BALL',exact=True).tap()
            p.wait_for_function("auditBattedCandidate() || controllerEvidenceAudit().phase==='post'",timeout=12000)
            found=p.evaluate('auditBattedCandidate()')
            if not found:
                p.get_by_role('button',name='RESULTS' if snap==4 else 'NEXT SNAP',exact=True).tap()
                continue
            p.locator(f'#vtargets [data-receiver="{found["i"]}"]').tap()
            p.locator(f'#vactions [data-pass-style="{found["type"]}"]').tap()
            p.get_by_role('button',name='TEACH TAPE',exact=True).wait_for()
            report=p.evaluate('controllerEvidenceAudit()')
            assert report['i']==found['i'] and report['type']==found['type'] and report['release']==found['t'],report
            assert report['result']=='INCOMPLETE' and report['offTarget'] and report['tip']['kind']=='tip' and not report['attempt'],report
            post=p.locator('#vquickreview .snap-coaching').text_content()
            reveal=p.locator('#vquickreview .daily-reveal-detail').text_content()
            baseline,test=p.evaluate('compareActualReveal()')
            assert baseline.pop('detail')=='Off-target throw'
            assert baseline=={k:v for k,v in test.items() if k!='detail'}
            expected='Batted at the line' if report['tip']['rusher'] and report['tip']['nearLine'] else 'Defender got a hand on it first'
            assert reveal==test['detail']==expected
            assert report['explanation']['message'] in post
            p.get_by_role('button',name='Compare every throw',exact=True).tap()
            film=p.locator('#vfilmnotes .placement-evidence').inner_text()
            assert 'from the intended spot' in film
            p.get_by_role('button',name='VIEW DEFLECTION',exact=True).tap()
            assert abs(p.evaluate('controllerEvidenceAudit().t')-report['explanation']['at'])<.001
            labels=p.locator('#vfilmnotes .rollout-evidence').all_text_contents()
            p.get_by_role('button',name='RELEASE FRAME',exact=True).tap()
            assert abs(p.evaluate('controllerEvidenceAudit().t')-report['release'])<.001
            p.get_by_role('button',name='BACK TO GRADE',exact=True).tap()
            assert p.locator('#vquickreview .snap-coaching').text_content()==post
            print(json.dumps({'width':width,'day':day,'snap':snap,'record':report,'post':post,'reveal':reveal,'film':film,'rolloutRows':labels}),flush=True)
            covered=True
            break
        assert covered,(width,day)
        assert not errors,errors
        c.close()
    b.close()
