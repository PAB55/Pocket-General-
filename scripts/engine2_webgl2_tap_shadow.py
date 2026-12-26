"""Actual Tap or Hold gestures under the bounded WebGL2 path."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
import engine2_skinned_team_tap_audit as tap
shared=tap.shared
a=shared.HOOK.index('draw=function(){');b=shared.HOOK.index('window.armFreezeTest=',a)
shared.HOOK=shared.HOOK[:a]+'''draw=function(){
 if(auditArm!==null&&!auditReady&&phase==='live'&&!physicsPending&&t>=auditArm&&(engine2TickGate||gpuLayers?.batch?.canPresent?.())){
  auditReady=true;t=auditArm;playbackStamp=performance.now()+120000;
  const out=drawOriginal();auditActive.add(performanceBackend());return out;
 }
 const out=drawOriginal();if(['live','flight','yac','scramble'].includes(phase))auditActive.add(performanceBackend());return out;
};
'''+shared.HOOK[b:]
raw=shared.create
def create(b,w,q,root,**kw):
 c,p,e=raw(b,w,q+'&engine2gpu=webgl2&engine2queue=2',root,**kw)
 p.wait_for_function("teamActive().capable&&teamActive().actors===22&&document.querySelector('.pg-render-layer')?.getContext('webgl2')")
 return c,p,e
shared.create=create
if __name__=='__main__':
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
  for w in (320,390):
   tap.play(b,w,True)
  b.close()
