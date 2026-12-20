"""Compare two builds while checking a recorded defender tip pose in live play and Film Room."""
import json, mimetypes, os, sys
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

BASE='https://pab55.github.io/Pocket-General-/'
HOOK="""
let sentPlacement=false,liveTipPose=0;
const placementDraw=draw;
draw=function(){
 const ret=placementDraw();
 if(phase==='flight'&&flight?.passContact?.kind==='tip'){
  const c=flight.passContact,cv=flight.airFrames[0].cv.length,k=c.rusher?'ru':'cv',d=c.defender-(c.rusher?cv:0);
  liveTipPose=Math.max(liveTipPose,eventPose(flight,t,k,d,cv,engine2ReducedMotion.matches).tipBlend??0);
 }
 if(phase==='live'&&!sentPlacement&&t>=.82){
  sentPlacement=true;
  queueMicrotask(()=>{
   if(phase!=='live')return;t=.82;playbackStamp=performance.now()+1000;
   let selected=[1,'touch'],found=false;
   for(const at of [.82,.95,1.19,1.55,2.07]){
    if(found||at>=limit-.08)break;
    for(const type of ['bullet','touch','lob']){
    for(let i=0;i<5&&!found;i++){
     if(!availableReceiver(i,at))continue;
     const e=resolvePassFlight({...evaluate(i,type,at),captureCatchAttempt:true});
     if(e.result==='INCOMPLETE'&&e.passContact?.kind==='tip'){selected=[i,type];t=at;found=true;}
    }
   }
   }
   choose(selected[0]);document.querySelector('#vactions [data-pass-style='+selected[1]+']').click();
  });
 }
 return ret;
};
window.armPlacementAudit=()=>{sentPlacement=false;liveTipPose=0;};
window.readTipPose=()=>{
 const e=record,c=e.passContact,cv=e.airFrames[0].cv.length,k=c.rusher?'ru':'cv',d=c.defender-(c.rusher?cv:0);
 const drawPoses=[];
 const sprite=tacticalSprite;
 try{tacticalSprite=(...args)=>{drawPoses.push(args[6]?.tipBlend??0);return sprite(...args);};draw();}
 finally{tacticalSprite=sprite;}
 return {time:t,at:e.release+c.at,liveTipPose,drawPoses,pose:eventPose(e,t,k,d,cv,engine2ReducedMotion.matches),rx:eventPose(e,t,'rx',e.i,cv)};
};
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
            p.evaluate('armPlacementAudit')
            p.get_by_role('button',name='SNAP BALL',exact=True).tap()
            p.get_by_role('button',name='TEACH TAPE',exact=True).wait_for(timeout=25000)
            row=p.evaluate('placementAudit()');rows.append(row)
            assert row['release'] in (.82,.95,1.19,1.55,2.07) and isinstance(row['epa'],(int,float)),row
            p.get_by_role('button',name='Compare every throw',exact=True).tap()
            if row['tipped'] and row['tipped']['kind']=='tip' and row['result']=='INCOMPLETE':
                p.get_by_role('button',name='VIEW DEFLECTION',exact=True).tap()
                evidence=p.evaluate('readTipPose()')
                assert abs(evidence['at']-evidence['time'])<1e-8
                assert not evidence['pose']['carry'] and not evidence['pose']['catchBlend']
                assert not evidence['rx']['missBlend']
                assert sum(x>0 for x in evidence['drawPoses'])==idx,evidence
                assert (evidence['liveTipPose']>.1)==bool(idx),evidence
                p.emulate_media(reduced_motion='reduce')
                assert not p.evaluate('readTipPose().pose.tipBlend??0')
                p.emulate_media(reduced_motion='no-preference')
                print('tip',row['tipped']['rusher'],evidence['liveTipPose'],flush=True)
            assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
            p.get_by_role('button',name='BACK TO GRADE',exact=True).tap()
            p.get_by_role('button',name='RESULTS' if j==4 else 'NEXT SNAP',exact=True).tap()
            print(src.name,j,row['result'],'off target' if row['miss'] else 'on target',flush=True)
        assert not errors,errors
        all_rows.append(rows);c.close()
    b.close()
before,after=all_rows
assert before==after,(before,after)
tips=sum(r['tipped'] is not None and r['tipped']['kind']=='tip' and r['result']=='INCOMPLETE' for r in after)
assert tips>0, after
print(json.dumps({'width':width,'matched':len(after),'tips':tips,'physics_EPA_rating_identical':True}))
