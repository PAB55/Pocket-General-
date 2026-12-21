"""Compare two builds while checking a recorded defender tip pose in live play and Film Room."""
import json, mimetypes, os, sys
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

BASE='https://pab55.github.io/Pocket-General-/'
HOOK="""
let sentPlacement=false,liveTipPose=0,liveBackends=new Set();
const placementDraw=draw;
draw=function(){
 const ret=placementDraw();
 if(phase==='flight'&&flight?.passContact?.kind==='tip'){
  liveBackends.add(performanceBackend());
  const c=flight.passContact,cv=flight.airFrames[0].cv.length,k=c.rusher?'ru':'cv',d=c.defender-(c.rusher?cv:0);
  liveTipPose=Math.max(liveTipPose,eventPose(flight,t,k,d,cv,engine2ReducedMotion.matches).tipBlend??0);
 }
 if(phase==='live'&&!sentPlacement&&t>=.82){
  sentPlacement=true;
  queueMicrotask(()=>{
   if(phase!=='live')return;t=.82;playbackStamp=performance.now()+1000;
   let selected=[1,'touch'],found=false,backup=null;
   for(const at of [.82,.65,.5,.95,1.19,1.55,2.07]){
    if(found)break;
    if(at>=limit-.08)continue;
    for(const type of ['bullet','touch','lob']){
    for(let i=0;i<5&&!found;i++){
     if(!availableReceiver(i,at))continue;
     const e=resolvePassFlight({...evaluate(i,type,at),captureCatchAttempt:true});
     if(e.result==='INCOMPLETE'&&e.passContact?.kind==='tip'){
      backup??=[i,type,at];
      if(e.passContact.rusher&&e.passContact.nearLine){selected=[i,type];t=at;found=true;}
     }
    }
   }
   }
   if(!found&&backup){selected=backup;t=backup[2];}
   choose(selected[0]);document.querySelector('#vactions [data-pass-style='+selected[1]+']').click();
  });
 }
 return ret;
};
window.armPlacementAudit=()=>{sentPlacement=false;liveTipPose=0;liveBackends.clear();};
window.readTipPose=(useHelmet=false)=>{
 const e=record,c=e.passContact,cv=e.airFrames[0].cv.length,k=c.rusher?'ru':'cv',d=c.defender-(c.rusher?cv:0);
 const drawPoses=[];
 const sprite=tacticalSprite,mesh=helmetMesh,old=helmet,oldPan=pan,actorPoint=visualFrame(t)[k][d];let backend=null,visible=true;
 try{
  helmet=useHelmet;resolutionDirty=true;
  if(helmet){const q=visualQB(t);pan=Math.atan2(actorPoint.x-q.x,actorPoint.z-q.z+.25)*180/Math.PI/2.65;}
  tacticalSprite=(...args)=>{drawPoses.push(args[6]?.tipBlend??0);return sprite(...args);};
  helmetMesh=(...args)=>{drawPoses.push(args[1]?.tipBlend??0);return mesh(...args);};
  draw();backend=performanceBackend();
  if(helmet){const a=project(actorPoint);visible=a.visible&&!helmetOffscreen(a.x,a.y,playerRadius(a),W,H);}
 }finally{tacticalSprite=sprite;helmetMesh=mesh;helmet=old;pan=oldPan;resolutionDirty=true;draw();}
 return {backend,visible,liveBackends:[...liveBackends],time:t,at:e.release+c.at,liveTipPose,drawPoses,pose:eventPose(e,t,k,d,cv,engine2ReducedMotion.matches),rx:eventPose(e,t,'rx',e.i,cv)};
};
window.placementAudit=()=>{
 const e=record;
 return {phase,settled:!preShift,release:e?.release,target:e?.target,aim:e?.intendedTarget,miss:e?.offTarget??false,attempt:e?.catchAttempt??null,tipped:e?.passContact??null,
 result:e?.result,reason:e?.deadReason,gain:e?.gain,epa:e?.epa?.value,score:e?.score,end:e?.end,rating:gameRating(sessionStats),cover:s[5],seed:seedPlay};
};
"""
gpu=os.environ.get('AUDIT_RENDERER')=='gpu'
canvas=os.environ.get('AUDIT_RENDERER')=='canvas'
day=int(os.environ.get('AUDIT_DAY','14'))
width=int(os.environ.get('AUDIT_WIDTH','390'))
height=844 if width==390 else 658
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] if gpu else ['--disable-gpu'])
    all_rows=[]; helmet_visible=[0,0]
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
        p.clock.set_fixed_time(datetime(2026,12,day,18,tzinfo=timezone.utc))
        p.goto(BASE,wait_until='domcontentloaded');p.wait_for_load_state('networkidle');p.locator('#navdaily').tap()
        if canvas:p.locator('#vrenderer').evaluate("(e)=>{e.value='canvas';e.dispatchEvent(new Event('change'))}")
        rows=[]
        for j in range(5):
            p.wait_for_function("placementAudit().phase==='pre'&&placementAudit().settled")
            p.evaluate('armPlacementAudit')
            p.get_by_role('button',name='SNAP BALL',exact=True).tap()
            p.get_by_role('button',name='TEACH TAPE',exact=True).wait_for(timeout=25000)
            row=p.evaluate('placementAudit()');rows.append(row)
            assert row['release'] in (.5,.65,.82,.95,1.19,1.55,2.07) and isinstance(row['epa'],(int,float)),row
            p.get_by_role('button',name='Compare every throw',exact=True).tap()
            if row['tipped'] and row['tipped']['kind']=='tip' and row['result']=='INCOMPLETE':
                p.get_by_role('button',name='VIEW DEFLECTION',exact=True).tap()
                evidence=p.evaluate('readTipPose()')
                assert abs(evidence['at']-evidence['time'])<1e-8
                assert not evidence['pose']['carry'] and not evidence['pose']['catchBlend']
                assert not evidence['rx']['missBlend']
                assert sum(x>0 for x in evidence['drawPoses'])==idx,evidence
                assert (evidence['liveTipPose']>.1)==bool(idx),evidence
                if canvas:
                    assert evidence['backend']=='canvas-all22',evidence
                    assert 'canvas-all22' in evidence['liveBackends'],evidence
                if gpu:
                    assert evidence['backend'] in ('gpu-field','gpu-sprites'),evidence
                    assert set(evidence['liveBackends'])&{'gpu-field','gpu-sprites'},evidence
                    helmet=p.evaluate('readTipPose(true)')
                    assert helmet['backend']=='canvas-helmet'
                    # The helmet camera legitimately clips players behind it.
                    if helmet['visible']:
                        helmet_visible[idx]+=1
                    assert sum(x>0 for x in helmet['drawPoses'])==int(bool(idx) and helmet['visible']),helmet
                p.emulate_media(reduced_motion='reduce')
                assert not p.evaluate('readTipPose().pose.tipBlend??0')
                p.emulate_media(reduced_motion='no-preference')
                print('tip',row['tipped']['rusher'],row['tipped']['nearLine'],evidence['backend'],evidence['liveTipPose'],flush=True)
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
if gpu:assert helmet_visible[0]==helmet_visible[1] and helmet_visible[0]>0,helmet_visible
if os.environ.get('AUDIT_REQUIRE_LINE_BAT')=='1':
    assert any(r['tipped'] and r['tipped']['kind']=='tip' and r['tipped']['rusher'] and r['tipped']['nearLine'] for r in after),after
print(json.dumps({'width':width,'matched':len(after),'tips':tips,'helmet_visible':helmet_visible,'line_bats':sum(bool(r['tipped'] and r['tipped']['kind']=='tip' and r['tipped']['rusher'] and r['tipped']['nearLine']) for r in after),'physics_EPA_rating_identical':True}))
