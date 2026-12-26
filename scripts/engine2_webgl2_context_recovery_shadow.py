"""Browser-only proof of capability fallback and live loss recovery at same freeze throw."""
import os,json
from inspect import getsource
from pathlib import Path
from playwright.sync_api import sync_playwright
import engine2_modern_art_touch_audit as s
ROOT=Path(__file__).resolve().parents[1]
OUT=Path(os.environ['AUDIT_DIR']);OUT.mkdir(parents=True,exist_ok=True)
a=s.HOOK.index('draw=function(){');b=s.HOOK.index('window.armFreezeTest=',a)
s.HOOK=s.HOOK[:a]+'''draw=function(){
 if(auditArm!==null&&!auditReady&&phase==='live'&&!physicsPending&&t>=auditArm&&(engine2TickGate||gpuLayers?.batch?.canPresent?.())){
  auditReady=true;t=auditArm;playbackStamp=performance.now()+120000;
  const out=drawOriginal();auditActive.add(performanceBackend());queueMicrotask(()=>cancelAnimationFrame(raf));return out;
 }
 const out=drawOriginal();if(['live','flight','yac','scramble'].includes(phase))auditActive.add(performanceBackend());return out;
};
window.loseActualGPU=()=>{const gl=gpuLayers.canvas.getContext('webgl2'),ext=gl?.getExtension('WEBGL_lose_context');if(!ext)return false;ext.loseContext();return true;};
window.redrawLostGPU=()=>draw();
'''+s.HOOK[b:]
s.HOOK=s.HOOK.replace('perf:window.PGPerf?.snapshot()','fences:gpuLayers?.batch?.fenceStats||null,perf:window.PGPerf?.snapshot()')
src=getsource(s.create).replace('if noinstancing:ctx.add_init_script','''if root==ROOT and os.environ.get('NO_WEBGL2')=='1':ctx.add_init_script("""const old=HTMLCanvasElement.prototype.getContext;
 HTMLCanvasElement.prototype.getContext=function(type,...args){return type==='webgl2'?null:old.call(this,type,...args);};""")
 if noinstancing:ctx.add_init_script''',1)
scope=vars(s).copy();scope['HOOK']=s.HOOK;exec(src,scope);create=scope['create']
def run(b,w,loss):
 os.environ['NO_WEBGL2']='0' if loss else '1'
 c,p,errors=create(b,w,'?engine2=1&engine2surface=shared&engine2mesh=resident&engine2asset=skinnedteam&engine2gpu=webgl2&engine2queue=2',root=ROOT)
 boot=p.evaluate('residentStats()');assert boot['team'] and boot['stats']['skinActors']==22,boot
 assert bool(boot['stats'].get('nativeWebGL2'))==loss,boot
 if not loss:assert not boot['fences']['enabled'],boot
 button=lambda name:p.get_by_role('button',name=name,exact=True)
 p.evaluate('armFreezeTest',1.05);button('SNAP BALL').tap()
 p.wait_for_function("freezeTest().ready&&freezeTest().phase==='live'",timeout=25000)
 if loss:
  assert p.evaluate('loseActualGPU()')
  p.wait_for_timeout(200);p.evaluate('redrawLostGPU()')
  p.wait_for_function("freezeTest().backend==='canvas-all22'")
 p.locator('#vfield').scroll_into_view_if_needed()
 state=p.evaluate('freezeTest()');assert state['t']==1.05,state
 planned=p.evaluate('auditCompletedChoice()');assert planned
 target=next(t for t in state['targets'] if t['i']==planned['i'])
 p.touchscreen.tap(target['x'],target['y']);p.wait_for_function("freezeTest().phase==='choose'")
 frozen=p.evaluate('freezeTest()');assert frozen['pick']==target['i'] and frozen['release']==1.05,frozen
 p.wait_for_timeout(200);p.locator('#vactions [data-pass-style='+planned['type']+']').tap()
 p.evaluate('releaseHeldClock()');p.wait_for_function("freezeTest().phase==='post'",timeout=40000)
 result=p.evaluate('freezeTest()');button('Compare every throw').tap()
 assert p.get_by_role('region',name='Every throw at your release').locator('button[data-pass-type]').count()==15
 assert p.evaluate('freezeTest().record')==result['record']
 ref=json.load(open(Path(os.environ['BASELINE_RECEIPT'])/f'ubo-compare-{w}.json'))['original'][1][0]
 row={k:result[k] for k in ('scenario','seed','record','stats','rating')};assert ref==row,(ref,row)
 assert not errors,errors
 p.locator('.broadcast').screenshot(path=str(OUT/f'{"loss" if loss else "no-webgl2"}-{w}.png'))
 print('RECOVERY',w,'real context loss' if loss else 'unsupported WebGL2',result['backend'],result['active'],row['record'],flush=True)
 c.close()
if __name__=='__main__':
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
  for w in (320,390):
   run(b,w,False);run(b,w,True)
  b.close()
