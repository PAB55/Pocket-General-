"""Real completion and drawn flight/YAC camera, deterministic per-frame ball receipt."""
import json,os,sys
from pathlib import Path
from playwright.sync_api import sync_playwright
import engine2_modern_art_touch_audit as s
BASE=Path(sys.argv[1]);CAND=Path(__file__).resolve().parents[1];OUT=Path(os.environ['AUDIT_DIR']);
s.HOOK+='''
window.auditMidfield=()=>{driveSpot=35;prep();};
function cameraBall(e,at){if(!e||at<e.release)return null;if(e.runFrames&&at>=e.catchAt){let carrier=sampleRunner(e,at),p=project(carrier);return {x:p.x+4*p.k,y:p.y-4*p.k,ground:carrier};}const b=screenBall(e,Math.max(0,Math.min(e.end-e.release,at-e.release)));return {x:b.x,y:b.y,ground:visibleBall(e,Math.max(0,Math.min(e.end-e.release,at-e.release))).p};}
let cameraWatch=false,cameraTrace=[];window.startCameraWatch=()=>{cameraTrace=[];cameraWatch=true;};
const watchedDraw=draw;draw=function(){const result=watchedDraw();if(cameraWatch&&['live','choose','flight','yac'].includes(phase)){const b=cameraBall(flight,t);cameraTrace.push({phase,t,low:cameraLow,depth:VIEW_YARDS,ball:b&&{visible:b.x>=0&&b.x<=W&&b.y>=0&&b.y<=H,x:b.x,y:b.y}});}return result;};
window.ballReceipt=()=>{cameraWatch=false;const save=t,low=cameraLow,rows=[];for(let a=record.release;a<=record.end+1e-8;a+=1/60){t=a;updateCamera();const b=cameraBall(record,a);rows.push({t:a,depth:VIEW_YARDS,low:cameraLow,visible:b&&b.x>=0&&b.x<=W&&b.y>=0&&b.y<=H,ground:b?.ground});}t=save;cameraLow=low;return {rows,trace:cameraTrace,record:freezeTest().record,stats:freezeTest().stats,rating:freezeTest().rating};};
'''
def run(b,repo,label):
 c,p,errors=s.create(b,390,'?drive3d=1&drivepacing=fixed&engine2camera=classic&engine2surface=shared&engine2mesh=resident&engine2asset=skinnedteam',repo);btn=lambda name:p.get_by_role('button',name=name,exact=True)
 p.wait_for_function("residentStats().team&&residentStats().stats.skinActors===22");p.evaluate('auditMidfield()');p.wait_for_function("freezeTest().phase==='pre'&&freezeTest().settled")
 for key in ['CALL PASS','SLANTS']:btn(key).tap()
 p.evaluate('startCameraWatch()');p.evaluate('armFreezeTest',1.05);btn('SNAP BALL').tap();p.wait_for_function("freezeTest().ready&&freezeTest().phase==='live'",timeout=20000)
 p.locator('#vfield').scroll_into_view_if_needed();planned=p.evaluate('auditCompletedChoice()');assert planned, 'No deterministic completion in this scenario';state=p.evaluate('freezeTest()');target=next(x for x in state['targets'] if x['i']==planned['i']);p.touchscreen.tap(target['x'],target['y']);p.wait_for_function("freezeTest().phase==='choose'");p.wait_for_timeout(250);p.locator('#vactions [data-pass-style='+planned['type']+']').tap();p.evaluate('releaseHeldClock()');p.wait_for_function("freezeTest().phase==='post'",timeout=40000)
 r=p.evaluate('ballReceipt()');assert r['record']['result']=='COMPLETE' and not errors,(r['record'],errors);assert len(set(x['depth'] for x in r['rows']+r['trace']))==1
 print(label,r['record']['result'],r['record']['gain'],'sampled',len(r['rows']),'drawn',len(r['trace']),'ball outside',sum(not x['visible'] for x in r['rows']),flush=True);c.close();return r
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']);a=json.loads((OUT/'ball-base.json').read_text()) if (OUT/'ball-base.json').exists() else run(b,BASE,'base');(OUT/'ball-base.json').write_text(json.dumps(a,indent=2));z=run(b,CAND,'candidate');(OUT/'ball-pair.json').write_text(json.dumps([a,z],indent=2));
 assert a['record']==z['record'] and a['stats']==z['stats'] and a['rating']==z['rating'];assert [r['ground'] for r in a['rows']]==[r['ground'] for r in z['rows']];assert all(not x['visible'] or y['visible'] for x,y in zip(a['rows'],z['rows']));assert all(x['ball'] is None or x['ball']['visible'] for x in z['trace']);print('MATCHED actual complete pass and ball/flight ground, no new ball clip, fixed drawn depth',flush=True);b.close()
