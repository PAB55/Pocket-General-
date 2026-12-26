"""Actual matched Coach snaps, real controls; save WebGL1 versus WebGL2 fixed-resolution pair."""
import os,json
from pathlib import Path
from playwright.sync_api import sync_playwright
import engine2_full_game_freeze_touch_audit as shared
ROOT=Path(__file__).resolve().parents[1]
a=shared.HOOK.index('draw=function(){');b=shared.HOOK.index('window.armFreezeTest=',a)
shared.HOOK=shared.HOOK[:a]+'''draw=function(){
 if(auditArm!==null&&!auditReady&&phase==='live'&&!physicsPending&&t>=auditArm&&(engine2TickGate||gpuLayers?.batch?.canPresent?.())){
  auditReady=true;t=auditArm;playbackStamp=performance.now()+120000;
  const out=drawOriginal();auditActive.add(performanceBackend());queueMicrotask(()=>cancelAnimationFrame(raf));return out;
 }
 const out=drawOriginal();if(['live','flight','yac','scramble'].includes(phase))auditActive.add(performanceBackend());return out;
};
'''+shared.HOOK[b:]
def run(p,modern):
 btn=lambda n:p.get_by_role('button',name=n,exact=True)
 p.wait_for_function("typeof freezeTest==='function'&&freezeTest().phase==='pre'&&freezeTest().settled&&freezeTest().backend==='gpu-engine2-preview'",timeout=25000)
 p.get_by_text('Drive pacing check',exact=True).tap()
 rows=[]
 for slot,concept in enumerate(['STICK','FLOOD','RUN','STICK','FLOOD','RUN']):
  p.wait_for_function("freezeTest().phase==='pre'&&freezeTest().settled")
  if concept=='RUN':
   for n in ['RUN BALL','ZONE','INSIDE ZONE','RIGHT']:btn(n).tap()
   btn('SNAP BALL').tap()
  else:
   btn('CALL PASS').tap();btn(concept).tap()
   p.evaluate('armFreezeTest',1.05);btn('SNAP BALL').tap()
   p.wait_for_function("freezeTest().ready&&freezeTest().phase==='live'",timeout=35000)
   p.locator('#vtargets button[data-receiver="0"]').tap();p.wait_for_function("freezeTest().phase==='choose'")
   p.locator('#vactions [data-pass-style=lob]').tap();p.evaluate('releaseHeldClock()')
  p.wait_for_function("freezeTest().phase==='post'",timeout=45000)
  r=p.evaluate('freezeTest()');assert r['record'],r
  if concept!='RUN':assert r['record']['release']==1.05
  else:assert r['record']['result']=='HANDOFF'
  rows.append({k:r[k] for k in ['record','stats','scenario','seed','rating']})
  print('SNAP',modern,slot,concept,r['record'],flush=True)
  btn('Read drive sample').tap()
  if slot<5:btn('Repeat matched drive').tap()
 rpt=p.locator('#vengine2qualification').inner_text();assert '6 completed same-renderer snaps' in rpt and 'Sample ready to compare' in rpt,rpt
 if modern:assert 'actual mesh: skinned team · WebGL2 UBO · queue 2' in rpt and 'peak 2' in rpt,rpt
 else:assert 'actual mesh: skinned team' in rpt and 'WEBGL1' in rpt,rpt
 btn('Save sample for native comparison').tap();saved=p.locator('#vengine2qualification').inner_text()
 print('ACTUAL REPORT',modern,saved,flush=True)
 return rows,saved
if __name__=='__main__':
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
  c,p,errors=shared.create(b,390,'?drive3d=1&engine2surface=shared&engine2mesh=resident&engine2asset=skinnedteam&drivepacing=fixed&engine2camera=classic&engine2compare=webgl2',ROOT)
  old,report=run(p,False)
  p.get_by_role('link',name='GPU comparison · WebGL2 UBO · fixed 1.50×').tap()
  p.wait_for_url('**engine2compare=webgl2&engine2gpu=webgl2&engine2queue=2',timeout=25000,wait_until='domcontentloaded')
  new,report=run(p,True)
  assert old==new,(old,new)
  assert 'Full-team WebGL1 · gpu-engine2-preview / skinned team · 6 snaps' in report and 'Full-team WebGL2 UBO queue 2 · gpu-engine2-preview / skinned team · WebGL2 UBO · queue 2 · 6 snaps' in report,report
  assert not errors,errors
  print('MATCHED 12 actual repeated snaps, no synthetic intervals, local GPU paired report saved',flush=True)
  c.close();b.close()
