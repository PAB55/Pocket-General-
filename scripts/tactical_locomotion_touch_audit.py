"""Matched standard-renderer Coach drives with optional directional locomotion."""
import os, json, sys
from pathlib import Path
from playwright.sync_api import sync_playwright
import engine2_pacing_touch_audit as shared
root=Path(__file__).resolve().parents[1]
# Add instrumentation after the existing live-control hook.
shared.HOOK += """
window.locomotionAudit=()=>({view:tacticalMotionPreview,track:!!tacticalTrack,cache:tacticalBodyCache.size,
 active:performanceBackend(),atlas:gpuLayers?.batch?.stats?.atlasEntries,perf:window.PGPerf.snapshot().backends});
window.locomotionReplayShot=()=>{teachStage=-1;teachPlaying=false;t=Math.min(1.05,record.release||record.end);draw();};
"""
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 rows=[]
 for flag in ('&motion2=0',''):
  c,p,errors=shared.create(b,root,'?drive3d=1&engine2surface=regular&drivepacing=fixed'+flag)
  btn=lambda label:p.get_by_role('button',name=label,exact=True)
  output=[]
  for step,call in enumerate(['run','pocket','rollout']):
   p.wait_for_function("pacingAudit().phase==='pre'&&pacingAudit().settled")
   p.evaluate('armPacingCase',call)
   if call=='run':
    for label in ['RUN BALL','ZONE','INSIDE ZONE','RIGHT']:btn(label).tap()
    btn('SNAP BALL').tap()
   else:
    btn('CALL PASS').tap();btn('STICK' if call=='pocket' else 'FLOOD').tap();btn('SNAP BALL').tap()
   btn('TEACH TAPE').wait_for(timeout=30000)
   state=p.evaluate('pacingAudit()')
   diag=p.evaluate('locomotionAudit()')
   assert state['active']==['gpu-field'],state
   assert diag['track']==(not flag),diag
   assert not errors,errors
   output.append(state['play'])
   btn('TEACH TAPE').tap();p.wait_for_function("pacingAudit().phase==='film'")
   assert p.evaluate('pacingAudit().play')==state['play']
   if call=='rollout':
    p.evaluate('locomotionReplayShot()')
    p.locator('.broadcast').screenshot(path='/tmp/locom'+('legacy' if flag else 'standard')+'.png')
   p.locator('#vtapeskip').tap()
   print(json.dumps({'flag':flag,'call':call,'outcome':state['play']['result'],'diag':diag}),flush=True)
   if step<2:btn('NEXT SNAP').tap()
  rows.append(output)
  c.close()
 assert rows[0]==rows[1],rows
 print('Three paired actual snaps: exact outcome, EPA, stats, replay; all GPU field.',flush=True)
 b.close()
