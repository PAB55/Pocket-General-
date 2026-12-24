"""Actual diagnostic navigation and renderer subtype, synthetic UI sample gate.
Synthetic intervals below test storage and rejection, not device performance.
"""
import os,json
from pathlib import Path
from playwright.sync_api import sync_playwright
import engine2_full_game_freeze_touch_audit as shared
ROOT=Path(__file__).resolve().parents[1]
shared.HOOK=shared.HOOK.replace('playbackStamp=performance.now()+10000;drawOriginal();','playbackStamp=performance.now()+120000;drawOriginal();queueMicrotask(()=>cancelAnimationFrame(raf));')
shared.HOOK+="""
window.nativeSynthetic=(variant,backend)=>{
 engine2Qualification.reset();
 const config=nativeComparisonConfig();for(let n=0;n<5;n++){engine2Qualification.begin(config);for(let i=0;i<40;i++)engine2Qualification.frame(i*16.7,'live',backend,i/60,cv.width,cv.height,variant);engine2Qualification.finish(config);}return [cv.width,cv.height];
};
window.nativeMesh=()=>({backend:performanceBackend(),mesh:engine2PreviewGPU?.batch?.skinnedTeam?'skinned team':engine2PreviewGPU?.batch?.skinnedQB?'skinned QB only':engine2PreviewGPU?.batch?.resident?'rigid resident':'other',fixed:fixedDrivePacing,camera:engine2BroadcastCamera});
"""
def ready(p,mode):
 p.wait_for_function("typeof freezeTest==='function'&&freezeTest().phase==='pre'&&freezeTest().settled")
 p.wait_for_function('nativeMesh().backend==='+json.dumps('gpu-engine2-preview' if mode=='team' else 'gpu-field'),timeout=25000)
def live_snap(p):
 btn=lambda name:p.get_by_role('button',name=name,exact=True)
 p.wait_for_function("freezeTest().phase==='pre'&&freezeTest().settled")
 btn('CALL PASS').tap();btn('STICK').tap();p.evaluate('armFreezeTest',1.05);btn('SNAP BALL').tap()
 p.wait_for_function("freezeTest().ready&&freezeTest().phase==='live'",timeout=25000)
 p.locator('#vtargets button[data-receiver="0"]').tap();p.wait_for_function("freezeTest().phase==='choose'")
 p.locator('#vactions [data-pass-style=lob]').tap();p.evaluate('releaseHeldClock()');p.wait_for_function("freezeTest().phase==='post'",timeout=45000)
 assert p.get_by_role('button',name='TEACH TAPE').is_visible()
if __name__=='__main__':
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  for w in [320,390]:
   c,p,errors=shared.create(b,w,'',ROOT)
   saves=p.evaluate("()=>[localStorage.getItem('pg-mode-v1'),localStorage.getItem('pg-campaign-v1')]")
   p.locator('#vgamesettings > summary').tap();link=p.locator('#v3dnative');assert link.is_visible()
   link.tap();p.wait_for_url('**drivepacing=fixed&engine2camera=classic',wait_until='domcontentloaded',timeout=25000)
   ready(p,'standard');assert p.evaluate('nativeMesh()')['fixed'] and not p.evaluate('nativeMesh()')['camera']
   live_snap(p)
   p.get_by_text('Drive pacing check',exact=True).tap();btn=lambda n:p.get_by_role('button',name=n,exact=True)
   btn('Read drive sample').tap();real=p.locator('#vengine2qualification').inner_text();assert '1 completed same-renderer snaps' in real and 'gpu-field' in real,real
   dims=p.evaluate("nativeSynthetic('standard','gpu-field')");btn('Save sample for native comparison').tap()
   assert 'Standard · gpu-field / standard · 5 snaps' in p.locator('#vengine2qualification').inner_text()
   link=p.get_by_role('link',name='Native comparison · full-team 3D · fixed 1.50×');link.tap();p.wait_for_url('**engine2asset=skinnedteam&drivepacing=fixed&engine2camera=classic',wait_until='domcontentloaded',timeout=25000)
   ready(p,'team');m=p.evaluate('nativeMesh()');assert m['mesh']=='skinned team' and m['fixed'] and not m['camera'],m
   live_snap(p);p.get_by_text('Drive pacing check',exact=True).tap()
   btn('Read drive sample').tap();r=p.locator('#vengine2qualification').inner_text();assert '1 completed same-renderer snaps' in r and 'actual mesh: skinned team' in r,r
   assert 'Standard · gpu-field / standard · 5 snaps' in r,r
   p.evaluate("nativeSynthetic('skinned QB only','gpu-engine2-preview')");btn('Save sample for native comparison').tap();r=p.locator('#vengine2qualification').inner_text()
   assert 'Fallback only; not full-team qualification' in r and 'Full-team 3D · not saved yet' in r,r
   p.evaluate("nativeSynthetic('skinned team','gpu-engine2-preview')");btn('Save sample for native comparison').tap();r=p.locator('#vengine2qualification').inner_text()
   assert 'Standard · gpu-field / standard · 5 snaps' in r and 'Full-team 3D · gpu-engine2-preview / skinned team · 5 snaps' in r,r
   assert f'SAVED LOCAL NATIVE COMPARISON · {dims[0]}×{dims[1]}' in r and 'Manual drive choices can differ' in r
   assert p.evaluate("()=>[localStorage.getItem('pg-mode-v1'),localStorage.getItem('pg-campaign-v1')]")==saves
   assert not errors,errors
   print(json.dumps({'width':w,'actualStandard':real,'actualTeam':m,'syntheticPairStorage':True,'syntheticFallbackRejected':True,'report':r}),flush=True)
   btn('Clear saved comparison').tap();assert 'SAVED LOCAL NATIVE COMPARISON' not in p.locator('#vengine2qualification').inner_text();c.close()
  b.close()
