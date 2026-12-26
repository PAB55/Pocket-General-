"""Actual completed pass; deterministic draw lifecycle null→flight→same-object arrival mutation, no variable outcome confound."""
import json,os,sys
from pathlib import Path
from playwright.sync_api import sync_playwright
import engine2_modern_art_touch_audit as s
BASE=Path(sys.argv[1]);CAND=Path(__file__).resolve().parents[1];OUT=Path(os.environ['AUDIT_DIR'])
s.HOOK+='''
window.auditMidfield=()=>{driveSpot=35;prep();};
let measureHistory=false,constructors=[],stageCalls=[];
const oldTrackFactory=window.PGTacticalLocomotion.createTrack,oldFootFactory=window.PGEngine2GroundContacts.create;
window.PGTacticalLocomotion.createTrack=function(roles,read,contact,gait,prefix){if(measureHistory)constructors.push({kind:'yaw',phase,t,seed:prefix?.length||0});return oldTrackFactory(roles,read,contact,gait,prefix);};
window.PGEngine2GroundContacts.create=function(roles,read,motion,prefix){if(measureHistory)constructors.push({kind:'foot',phase,t,seed:prefix?.length||0});return oldFootFactory(roles,read,motion,prefix);};
const oldTrackAt=tacticalTrackAt;tacticalTrackAt=function(at,e,run){if(!measureHistory)return oldTrackAt(at,e,run);const now=performance.now(),v=oldTrackAt(at,e,run);stageCalls.push({phase,t:at,ms:performance.now()-now});return v;};
window.fixedHistoryBenchmark=async()=>{
 const e=record,save={t,phase,flight},rows=[],sequence=[];
 if(!e||e.result!=='COMPLETE'||!e.runFrames)throw Error('Need actual completion and continuation');
 for(let i=0;i<=Math.ceil(e.end*60);i++)sequence.push(Math.min(e.end,i/60));sequence.push(e.release,e.catchAt);const times=[...new Set(sequence)].sort((a,b)=>a-b);
 const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
 function start(){tacticalTrack=tacticalRunTrack=tactical3DTrack=null;const current={...e};delete current.runFrames;delete current.runContactFrames;return current;}
 function apply(at,current){t=at;phase=at<e.release?'live':at<e.catchAt?'flight':'yac';if(at>=e.catchAt){current.runFrames=e.runFrames;current.runContactFrames=e.runContactFrames;}flight=at<e.release?null:current;}
 cancelAnimationFrame(raf);auditArm=null;auditReady=false;
 let current=start();for(const at of times){apply(at,current);await frame();draw();}
 current=start();let skips=0;PGPerf.reset();measureHistory=true;constructors=[];stageCalls=[];
 for(const at of times){apply(at,current);await frame();while(engine2FrameActive&&animationNeedsPresentation()&&gpuLayers?.batch?.canPresent&&!gpuLayers.batch.canPresent()){skips++;await frame();}const now=performance.now();PGPerf.frame(now,phase,performanceBackend(),t,cv.width,cv.height);draw();
  const f=visualFrame(at),q=visualQB(at),p=[q,...f.rx,...f.cv,...f.ru,...f.ol].map(project),b=at<e.release?null:at<e.catchAt?screenBall(e,at-e.release):project(sampleRunner(e,at));
  rows.push({at,phase,depth:VIEW_YARDS,low:cameraLow,world:[q,f],projected:p,ball:b,hit:hits.map(h=>({x:h.x,y:h.y,i:h.i})),mesh:{...engine2PreviewGPU.batch.stats},surface:{w:cv.width,h:cv.height}});
 }
 measureHistory=false;const perf=PGPerf.snapshot(),receipt={rows,perf,skips,constructors,stageCalls,record:freezeTest().record,stats:freezeTest().stats,rating:freezeTest().rating};({t,phase,flight}=save);draw();return receipt;
};
'''
def run(b,repo,label):
 c,p,errors=s.create(b,390,'?drive3d=1&drivepacing=fixed&engine2camera=classic&engine2surface=shared&engine2mesh=resident&engine2asset=skinnedteam',repo);btn=lambda name:p.get_by_role('button',name=name,exact=True)
 p.wait_for_function("residentStats().team&&residentStats().stats.skinActors===22");p.evaluate('auditMidfield()');p.wait_for_function("freezeTest().phase==='pre'&&freezeTest().settled")
 for key in ['CALL PASS','SLANTS']:btn(key).tap()
 p.evaluate('armFreezeTest',1.05);btn('SNAP BALL').tap();p.wait_for_function("freezeTest().ready&&freezeTest().phase==='live'",timeout=20000);p.locator('#vfield').scroll_into_view_if_needed();planned=p.evaluate('auditCompletedChoice()');assert planned;state=p.evaluate('freezeTest()');target=next(x for x in state['targets'] if x['i']==planned['i']);p.touchscreen.tap(target['x'],target['y']);p.wait_for_function("freezeTest().phase==='choose'");p.locator('#vactions [data-pass-style='+planned['type']+']').tap();p.evaluate('releaseHeldClock()');p.wait_for_function("freezeTest().phase==='post'",timeout=40000)
 r=p.evaluate('fixedHistoryBenchmark()');assert r['record']['result']=='COMPLETE' and not errors,(r['record'],errors)
 transitions=[{**x,'ms':next((v['ms'] for v in r['stageCalls'] if v['phase']==x['phase'] and v['t']==x['t']),None)} for x in r['constructors'] if x['kind']=='yaw'];print(label,json.dumps(dict(rows=len(r['rows']),transitions=transitions,frame=r['perf']['frameInterval'],draw=r['perf']['draw'],stages=r['perf']['previewStages'],mesh=r['rows'][0]['mesh'])),flush=True);c.close();return r
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']);a=run(b,BASE,'base');(OUT/'fixed-base.json').write_text(json.dumps(a,indent=2));z=run(b,CAND,'candidate');(OUT/'fixed-candidate.json').write_text(json.dumps(z,indent=2));
 assert a['record']==z['record'] and a['stats']==z['stats'] and a['rating']==z['rating'];assert a['rows']==z['rows'], 'world/camera/mesh receipt mismatch';assert any(x['seed']>0 and x['phase']=='flight' for x in z['constructors']) and any(x['seed']>0 and x['phase']=='yac' for x in z['constructors']);print('MATCHED fixed actual world/hits/ball/camera/mesh/identity, release and same-object arrival prefix reuse',flush=True);b.close()
