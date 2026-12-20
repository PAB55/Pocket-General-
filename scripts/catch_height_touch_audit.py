"""Compare two builds while reading recorded catch height in Daily Five and Film Room."""
import json, mimetypes, os, sys
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

BASE='https://pab55.github.io/Pocket-General-/'
HOOK="""
let sentPlacement=false,lookForMiss=false;
const placementDraw=draw;
draw=function(){
 const ret=placementDraw();
 if(phase==='live'&&!sentPlacement&&t>=1.19){
  sentPlacement=true;
  queueMicrotask(()=>{
   if(phase!=='live')return;t=1.19;playbackStamp=performance.now()+1000;
   const selected=lookForMiss?[4,'lob']:[1,'touch'];
   choose(selected[0]);document.querySelector('#vactions [data-pass-style='+selected[1]+']').click();
  });
 }
 return ret;
};
window.armPlacementAudit=mode=>{lookForMiss=mode;sentPlacement=false;};
window.placementAudit=()=>{
 const e=record;
 return {phase,settled:!preShift,release:e?.release,target:e?.target,aim:e?.intendedTarget,miss:e?.offTarget??false,attempt:e?.catchAttempt??null,tipped:e?.passContact??null,
 result:e?.result,reason:e?.deadReason,gain:e?.gain,epa:e?.epa?.value,score:e?.score,end:e?.end,rating:gameRating(sessionStats),cover:s[5],seed:seedPlay};
};
"""
width=int(os.environ.get('AUDIT_WIDTH','390'))
height=844 if width==390 else 658
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--disable-gpu'])
    all_rows=[]
    for idx,src in enumerate((Path(sys.argv[1]),Path(__file__).resolve().parents[1])):
        raw=(src/'index.html').read_text()
        i=raw.rindex('})();')
        html=raw[:i]+HOOK+raw[i:]
        c=b.new_context(viewport={'width':width,'height':height},is_mobile=True,has_touch=True,device_scale_factor=2,service_workers='block')
        def route(q):
            if not q.request.url.startswith(BASE):return q.abort()
            f=urlsplit(q.request.url[len(BASE):]).path or 'index.html'
            try:q.fulfill(status=200,body=html if f=='index.html' else (src/f).read_bytes(),content_type=mimetypes.guess_type(f)[0] or 'application/octet-stream')
            except OSError:q.abort()
        c.route('**/*',route)
        p=c.new_page();p.set_default_timeout(20000);errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
        p.clock.set_fixed_time(datetime(2026,12,14,18,tzinfo=timezone.utc))
        p.goto(BASE,wait_until='domcontentloaded');p.wait_for_load_state('networkidle');p.locator('#navdaily').tap()
        rows=[]
        for j in range(5):
            p.wait_for_function("placementAudit().phase==='pre'&&placementAudit().settled")
            p.evaluate('armPlacementAudit',j == 4)
            p.get_by_role('button',name='SNAP BALL',exact=True).tap()
            p.get_by_role('button',name='TEACH TAPE',exact=True).wait_for(timeout=25000)
            row=p.evaluate('placementAudit()');rows.append(row)
            assert row['release']==1.19 and isinstance(row['epa'],(int,float)),row
            if j==4:
                assert row['result']=='INCOMPLETE' and row['reason']=='DROPPED PASS' and row['attempt']['height']>2.30,row
                detail=p.locator('.daily-reveal-detail')
                assert detail.inner_text()==('High catch attempt' if idx else 'DROPPED PASS')
                assert ('reached for a high ball' in p.locator('#vquickreview .snap-coaching').inner_text())==bool(idx)
            p.get_by_role('button',name='Compare every throw',exact=True).tap()
            if j==4:
                assert ('high ball (' in p.locator('#vfilmnotes').inner_text())==bool(idx)
                assert p.locator('#vscrub').is_visible()
                p.locator('#vscrub').evaluate("(e)=>{e.value=500;e.dispatchEvent(new Event('input'));}")
                assert p.evaluate('placementAudit()')=={**row,'phase':'film'}
            assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
            p.get_by_role('button',name='BACK TO GRADE',exact=True).tap()
            p.get_by_role('button',name='RESULTS' if j==4 else 'NEXT SNAP',exact=True).tap()
            print(src.name,j,row['result'],'off target' if row['miss'] else 'on target',flush=True)
        assert not errors,errors
        all_rows.append(rows);c.close()
    b.close()
before,after=all_rows
assert before==after,(before,after)
print(json.dumps({'width':width,'matched':len(after),'high_ball_height':after[-1]['attempt']['height'],'results_and_EPA_identical':True}))
