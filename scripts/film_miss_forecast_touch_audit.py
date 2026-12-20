"""Compare live baseline and the on-demand Film Room forecast prototype."""
import json, mimetypes, os, sys, time
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

BASE='https://pab55.github.io/Pocket-General-/'
HOOK="""
let sentPlacement=false,lookForMiss=false;
window.delayPlacementReply=false;
window.disablePlacementWorker=false;
window.placementPreviewActive=0;
window.placementQueuedReplies=0;
const OriginalWorker=window.Worker;
window.Worker=class extends OriginalWorker{
 constructor(url,...args){
  const preview=String(url).includes('filmplacement=preview1');
  if(preview&&window.disablePlacementWorker)throw Error('Preview worker disabled for test');
  super(url,...args);this.preview=preview;
  if(this.preview)window.placementPreviewActive++;
 }
 terminate(){
  if(this.preview){window.placementPreviewActive--;this.preview=false;}
  return super.terminate();
 }
 set onmessage(handler){
  if(!this.preview||!window.delayPlacementReply){super.onmessage=handler;return;}
  super.onmessage=(msg)=>{window.placementQueuedReplies++;setTimeout(()=>handler(msg),1200);};
 }
};

const placementDraw=draw;
draw=function(){
 const ret=placementDraw();
 if(phase==='live'&&!sentPlacement&&t>=1.19){
  sentPlacement=true;
  queueMicrotask(()=>{
   if(phase!=='live')return;t=1.19;playbackStamp=performance.now()+1000;
   let fallback=[1,'touch'],selected=fallback;
   if(lookForMiss){
    const candidates=[];
    for(let i=0;i<ids.length;i++)if(availableReceiver(i,t)){
     for(const type of ['touch','bullet','lob']){
      const candidate=resolvePassFlight({...evaluate(i,type,t),captureCatchAttempt:true});
      if(candidate.offTarget)candidates.push([i,type,candidate]);
     }
    }
    const miss=candidates.find(e=>e[2].result==='INCOMPLETE'&&!e[2].catchAttempt)||candidates[0];
    if(miss)selected=miss;
   }
   choose(selected[0]);document.querySelector('#vactions [data-pass-style='+selected[1]+']').click();
  });
 }
 return ret;
};
window.armPlacementAudit=mode=>{lookForMiss=mode;sentPlacement=false;};
window.placementAudit=()=>{
 const e=record;
 return {phase,settled:!preShift,release:e?.release,target:e?.target,aim:e?.intendedTarget,miss:e?.offTarget??false,attempt:e?.catchAttempt??null,tipped:e?.passContact??null,
 result:e?.result,reason:e?.deadReason,gain:e?.gain,epa:e?.epa?.value,rating:gameRating(sessionStats),cover:s[5],seed:seedPlay};
};
"""
width=int(os.environ.get('AUDIT_WIDTH','390'))
height=844 if width==390 else 658
with sync_playwright() as pw:
    browser=os.environ.get('AUDIT_BROWSER','chromium')
    b=pw.webkit.launch() if browser=='webkit' else pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--disable-gpu'])
    all_rows=[]; wall=[]; compute=[]
    for idx,src in enumerate((Path(sys.argv[1]),Path(__file__).resolve().parents[1])):
        raw=(src/'index.html').read_text()
        i=raw.rindex('})();')
        html=raw[:i]+HOOK+raw[i:]
        c=b.new_context(viewport={'width':width,'height':height},is_mobile=True,has_touch=True,device_scale_factor=2,service_workers='block')
        def route(q):
            if not q.request.url.startswith(BASE):return q.abort()
            f=urlsplit(q.request.url[len(BASE):]).path or 'index.html'
            if f.endswith(('.json','.csv','.gz')):return q.abort()
            try:q.fulfill(status=200,body=html if f=='index.html' else (src/f).read_bytes(),content_type=mimetypes.guess_type(f)[0] or 'application/octet-stream')
            except OSError:q.abort()
        c.route('**/*',route)
        p=c.new_page();p.set_default_timeout(20000);errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
        p.clock.set_fixed_time(datetime(2026,12,17,23,tzinfo=timezone.utc))
        p.goto(BASE+('?filmplacement=1' if idx else ''),wait_until='domcontentloaded');p.locator('#navdaily').tap()
        rows=[]
        for j in range(5):
            p.wait_for_function("placementAudit().phase==='pre'&&placementAudit().settled")
            p.evaluate('armPlacementAudit',j not in (0,2))
            p.get_by_role('button',name='SNAP BALL',exact=True).tap()
            p.get_by_role('button',name='TEACH TAPE',exact=True).wait_for(timeout=25000)
            row=p.evaluate('placementAudit()');rows.append(row)
            assert row['release']==1.19 and isinstance(row['epa'],(int,float)),row
            assert not p.locator('#vcoach .placement-evidence').count()
            p.get_by_role('button',name='Compare every throw',exact=True).tap()
            out=p.locator('#vfilmnotes .film-placement-preview')
            if idx:
                status=out.get_by_role('status')
                run=out.get_by_role('button',name='Estimate off-target risk')
                assert out.is_visible() and status.inner_text()==''
                if j in (0,1,2):
                    p.evaluate('window.delayPlacementReply=true; window.placementQueuedReplies=0')
                    if j==0:
                        p.locator('#vfilmnotes .film-throw-grid button').last.tap()
                    run.tap()
                    p.wait_for_function('window.placementQueuedReplies===1')
                    if j==0:
                        p.locator('#vscrub').evaluate("(e)=>{e.value=600;e.dispatchEvent(new Event('input'));}")
                    elif j==1:
                        p.get_by_role('button',name='BACK TO GRADE',exact=True).tap()
                        assert p.evaluate('window.placementPreviewActive')==0
                        p.get_by_role('button',name='Compare every throw',exact=True).tap()
                    else:
                        p.locator('#vfilmnotes .film-throw-grid button').last.tap()
                    assert p.evaluate('window.placementPreviewActive')==0
                    p.wait_for_timeout(1250)
                    assert status.inner_text()=='' and run.is_enabled()
                    p.evaluate('window.delayPlacementReply=false')
                if j==3:
                    p.evaluate('window.disablePlacementWorker=true')
                    run.tap()
                    assert status.inner_text()=='Experimental estimate unavailable.'
                    assert run.is_enabled() and p.evaluate('window.placementPreviewActive')==0
                    assert p.locator('.film-throw-grid button').count()>=3
                    p.evaluate('window.disablePlacementWorker=false')
                start=time.monotonic();run.tap()
                p.wait_for_function("document.querySelector('.film-placement-preview p')?.textContent.startsWith('Experimental ·')",timeout=4000)
                wall.append((time.monotonic()-start)*1000)
                compute.append(float(out.get_attribute('data-worker-ms')))
                assert 'No change to grade or EPA' in status.inner_text()
                assert p.evaluate('placementAudit()')=={**row,'phase':'film'}
            else:
                assert not out.count()
            p.get_by_role('button',name='BACK TO GRADE',exact=True).tap()
            p.get_by_role('button',name='RESULTS' if j==4 else 'NEXT SNAP',exact=True).tap()
            print(src.name,j,row['result'],'off target' if row['miss'] else 'on target',flush=True)
        assert not errors,errors
        all_rows.append(rows);c.close()
    b.close()
before,after=all_rows
assert before==after,(before,after)
assert any(r['miss'] for r in after) and any(not r['miss'] for r in after),after
print(json.dumps({'browser':browser,'width':width,'matched':len(after),'results_and_EPA_identical':True,'tap_to_result_ms':wall,'worker_compute_ms':compute,'delayed_response_discarded_after':['scrub','close/reopen','alternate selection'],'unavailable_worker_recovered':True}))
