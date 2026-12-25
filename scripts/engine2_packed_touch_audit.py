"""Real Coach snap controls; compare indexed versus packed color stream."""
import json,os
from pathlib import Path
from playwright.sync_api import sync_playwright
import engine2_pacing_touch_audit as shared
root=Path(__file__).resolve().parents[1]
shared.HOOK += """
window.packedMeshAudit=()=>({stats:engine2PreviewGPU?.batch?.stats,perf:window.PGPerf.snapshot(),enabled:engine2FrameActive,selected:usePackedMesh,preview:engine2PreviewRequested});
"""
def run(b,kind):
 c,p,errors=shared.create(b,root,'?drive3d=1&drivepacing=fixed&engine2mesh='+kind)
 button=lambda label:p.get_by_role('button',name=label,exact=True)
 rows=[]
 for step,call in enumerate(['run','pocket','rollout']):
  p.wait_for_function("pacingAudit().phase==='pre'&&pacingAudit().settled")
  p.evaluate('armPacingCase',call)
  if call=='run':
   for label in ['RUN BALL','ZONE','INSIDE ZONE','RIGHT']:button(label).tap()
   button('SNAP BALL').tap()
  else:
   button('CALL PASS').tap();button('STICK' if call=='pocket' else 'FLOOD').tap();button('SNAP BALL').tap()
  button('TEACH TAPE').wait_for(timeout=45000)
  state=p.evaluate('pacingAudit()');diag=p.evaluate('packedMeshAudit()')
  assert state['active']==['gpu-engine2-preview'],state
  assert diag['enabled'] and diag['stats']['packedColor']==(kind=='packed'),diag
  assert not errors,errors
  play=state['play'];rows.append(play)
  button('TEACH TAPE').tap();p.wait_for_function("pacingAudit().phase==='film'")
  assert p.evaluate('pacingAudit().play')==play
  p.locator('#vtapeskip').tap()
  print(json.dumps({'kind':kind,'step':step,'call':call,'play':play,'stats':diag['stats'],'stages':diag['perf']['previewStages']}),flush=True)
  if step<2:button('NEXT SNAP').tap()
 c.close()
 return rows
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 if os.getenv('PACKED_GATE_ONLY')=='1':
  for query,should_preview in [('?engine2mesh=packed',False),('?drive3d=1&engine2surface=regular&engine2mesh=packed',False),('?drive3d=1&drivepacing=fixed&engine2mesh=packed',True)]:
   c,p,err=shared.create(b,root,query)
   state=p.evaluate('packedMeshAudit()')
   assert state['preview']==state['selected']==should_preview and not err,(query,state,err)
   c.close()
  print('Packed stream requires opted-in shared 3D drive; normal/regular unchanged.')
  b.close();raise SystemExit
 order=['packed','indexed'] if os.getenv('PACKED_FIRST')=='1' else ['indexed','packed']
 rows={kind:run(b,kind) for kind in order};a,z=rows['indexed'],rows['packed']
 assert a==z,(a,z)
 print(json.dumps({'matchedActualSnaps':len(a),'identicalPhysicsEPAStatsReplay':True}),flush=True)
 b.close()
