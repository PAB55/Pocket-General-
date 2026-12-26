"""Actual game generated trajectories, public planned camera vs existing camera; independent of graphics output."""
import os,sys,json
from pathlib import Path
from playwright.sync_api import sync_playwright
import engine2_modern_art_touch_audit as s
OUT=Path(os.environ['AUDIT_DIR']); ROOT=Path(__file__).resolve().parents[1]
s.HOOK+='''
window.auditCalls=()=>coachPassCalls.slice();
window.auditSpot=(spot)=>{driveSpot=spot;prep();};
window.auditCall=(call)=>coachCallPass(call);
window.auditFullDomains=()=>{const los=s[3],q=qb(0).z,old=tacticalDepth(los,q),depth=plannedPassCameraDepth(los,q,sim[0],s[6]);function home(d){const min=-END_ZONE,max=Math.max(min,FIELD_YARDS+END_ZONE+rearCameraMargin(los)-d),back=los>=80?5:BACKFIELD_YARDS;return cl(los+q-back,min,max)-los;}let checked=0,clipped=0,newClipped=0,oldClipped=0,initialCount=0,baseInitialCount=0,hitRegressions=0,hitChecks=0,details=[];for(let at=0;at<=Math.min(MAX_LIVE,sim.length*DT-DT,contactTime??MAX_LIVE)+1e-6;at+=.05){const f=frameAt(at);for(let i=0;i<f.rx.length;i++){if(!availableReceiver(i,at))continue;checked++;const r=f.rx[i],a=all22Project(r,W,H,home(old)+old,old),b=all22Project(r,W,H,home(depth)+depth,depth),visible=p=>p.x>=0&&p.x<=W&&p.y>=10&&p.y<=H-5,oa=visible(a),nb=visible(b);if(!oa)oldClipped++;if(!nb)newClipped++;for(const mesh of [false,true]){const hitVisible=p=>{const radius=(mesh?12.2:8.5)*(.65+.35*Math.max(.78,p.k)),y=p.y-radius*1.2;return p.x>=10&&p.x<=W-10&&y>=10&&y<=H-10;};hitChecks++;if(hitVisible(a)&&!hitVisible(b)){hitRegressions++;if(details.length<12)details.push({hit:true,mesh,at,i,r,a,b});}}if(oa&&!nb){clipped++;if(details.length<12)details.push({at,i,r,a,b});}}if(at===0){const count=d=>[qb(0),...f.rx,...f.cv,...f.ru,...f.ol].map(r=>all22Project(r,W,H,home(d)+d,d)).filter(p=>p.x>=0&&p.x<=W&&p.y>=0&&p.y<=H).length;initialCount=count(depth);baseInitialCount=count(old);}}return {los,concept:s[0],depth,old,actual:VIEW_YARDS,checked,clipped,newClipped,oldClipped,initialCount,baseInitialCount,hitRegressions,hitChecks,details};};
'''
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']);c,p,errors=s.create(b,320,'?drive3d=1&engine2surface=regular&drivepacing=fixed',ROOT);calls=p.evaluate('auditCalls()');rows=[]
 for spot in [1,25,35,50,80,99]:
  p.evaluate('auditSpot',spot);p.wait_for_function("freezeTest().phase==='pre'&&freezeTest().settled")
  for call in calls:
   p.evaluate('auditCall',call);p.wait_for_function("freezeTest().phase==='pre'&&freezeTest().settled")
   r=p.evaluate('auditFullDomains()');assert r['actual']==r['depth'],r;rows.append(r)
   if r['clipped'] or r['hitRegressions'] or r['initialCount']<r['baseInitialCount']: print('REGRESSION',json.dumps(r),flush=True)
  (OUT/'actual-domains.json').write_text(json.dumps(rows,indent=2));print('ACTUAL SPOT',spot,'cases',len(rows),'new clips',sum(r['clipped'] for r in rows),flush=True)
 print(json.dumps(dict(cases=len(rows),changed=sum(r['depth']<r['old'] for r in rows),legalSamples=sum(r['checked'] for r in rows),clipped=sum(r['clipped'] for r in rows),oldClipped=sum(r['oldClipped'] for r in rows),newClipped=sum(r['newClipped'] for r in rows),notAll22=sum(r['initialCount']!=22 for r in rows),initialRegression=sum(r['initialCount']<r['baseInitialCount'] for r in rows),hitChecks=sum(r['hitChecks'] for r in rows),hitRegressions=sum(r['hitRegressions'] for r in rows))),flush=True)
 assert not errors,errors;c.close();b.close()
