"""Matched Coach controls, actual worker, optional smooth rollout and Film Room."""
import json,os
from pathlib import Path
from playwright.sync_api import sync_playwright
import engine2_pacing_touch_audit as shared
root=Path(__file__).resolve().parents[1]
shared.HOOK=shared.HOOK.replace('[data-qb-move=\"1\"]','[data-qb-move=\"0\"]')
shared.HOOK+="""
let usedSmooth=false,workerAccepted=0;
const originalTrajectory=requestTrajectory;
requestTrajectory=function(input,accept,fail,job){
 return originalTrajectory(input,(result,ms)=>{if(input.scenarioInfo?.smoothStepUp===true){usedSmooth=true;workerAccepted++;}return accept(result,ms);},fail,job);
}
window.brakingAudit=()=>({smooth:scenarioInfo?.smoothStepUp===true,usedSmooth,workerAccepted,
 evidence:throwEvidence?.input?.scenarioInfo?.smoothStepUp===true,
 pose:extended&&side===0?[visualQB(ex),visualQB(ex+.20),visualQB(ex+.50)]:null,
 active:performanceBackend()});
"""
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 rows=[]
 for flag in ('&smoothstep=0',''):
  c,p,errors=shared.create(b,root,'?drive3d=1&engine2surface=regular&drivepacing=fixed&motion2=1'+flag)
  btn=lambda label:p.get_by_role('button',name=label,exact=True)
  data=[]
  for i,call in enumerate(['pocket','rollout']):
   p.wait_for_function("pacingAudit().phase==='pre'&&pacingAudit().settled")
   p.evaluate('armPacingCase',call)
   btn('CALL PASS').tap();btn('STICK' if call=='pocket' else 'FLOOD').tap();btn('SNAP BALL').tap()
   btn('TEACH TAPE').wait_for(timeout=30000)
   d=p.evaluate('pacingAudit()');a=p.evaluate('brakingAudit()')
   assert d['active']==['gpu-field'] and d['play']['release']==1.1,d
   enabled=(not flag) and call=='rollout'
   assert a['smooth']==enabled and a['evidence']==enabled,a
   if enabled:assert a['usedSmooth'] and a['workerAccepted']>0,a
   assert not errors,errors
   btn('TEACH TAPE').tap();p.wait_for_function("pacingAudit().phase==='film'")
   assert p.evaluate('pacingAudit().play')==d['play']
   p.locator('#vtapeskip').tap()
   print(json.dumps({'flag':flag,'call':call,'physics':d['play'],'audit':a}),flush=True)
   data.append((d,a))
   if i==0:btn('NEXT SNAP').tap()
  rows.append(data);c.close()
 assert rows[0][0][0]['play']==rows[1][0][0]['play'],'pocket changed'
 assert rows[0][1][1]['pose']!=rows[1][1][1]['pose'],'no step-up change'
 print('Actual Coach control path: pocket identical, manual step-up worker and Film Room verified.',flush=True)
 b.close()
