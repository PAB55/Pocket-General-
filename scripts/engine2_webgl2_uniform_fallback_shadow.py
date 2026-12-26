"""Real browser UBO fallback to native WebGL2 texture when uniform blocks are unavailable."""
import os,sys,json
from inspect import getsource
from pathlib import Path
from playwright.sync_api import sync_playwright
import engine2_modern_art_touch_audit as s
ROOT=Path(__file__).resolve().parents[1]
# Clamp the test release before its single draw rather than issuing a
# second GPU frame from inside the first draw (which would inflate the queue).
a=s.HOOK.index('draw=function(){');b=s.HOOK.index('window.armFreezeTest=',a)
s.HOOK=s.HOOK[:a]+'''draw=function(){
 if(auditArm!==null&&!auditReady&&phase==='live'&&!physicsPending&&t>=auditArm&&(engine2TickGate||gpuLayers?.batch?.canPresent?.())){
  auditReady=true;t=auditArm;playbackStamp=performance.now()+120000;
  const out=drawOriginal();auditActive.add(performanceBackend());queueMicrotask(()=>cancelAnimationFrame(raf));return out;
 }
 const out=drawOriginal();if(['live','flight','yac','scramble'].includes(phase))auditActive.add(performanceBackend());return out;
};
'''+s.HOOK[b:]
s.HOOK=s.HOOK.replace('perf:window.PGPerf?.snapshot()','fences:gpuLayers?.batch?.fenceStats||null,perf:window.PGPerf?.snapshot()')
force=os.environ.get('FORCE_SMALL_UBO','1')=='1'
src=getsource(s.create).replace('if noinstancing:ctx.add_init_script', '''ctx.add_init_script("""const get=WebGL2RenderingContext.prototype.getParameter;
 WebGL2RenderingContext.prototype.getParameter=function(n){return n===this.MAX_UNIFORM_BLOCK_SIZE?8192:get.call(this,n);};""")
 if noinstancing:ctx.add_init_script''',1) if force else getsource(s.create)
scope=vars(s).copy();scope['HOOK']=s.HOOK;exec(src,scope);create=scope['create']
def wrap(b,w,q,root=ROOT,**kw):return create(b,w,q+'&engine2gpu=webgl2&engine2queue=2',root=root,**kw)
s.create=wrap
if __name__=='__main__':
 with sync_playwright() as p:
  b=p.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
  for w in (320,390):
   a=s.play(b,w,'art',root=ROOT)
   ref=json.load(open(Path(os.environ['BASELINE_RECEIPT'])/f'ubo-compare-{w}.json'))['original']
   assert ref[1]==a[1],(ref[1],a[1])
   stats=a[2]['stats'];assert stats['nativeWebGL2'] and stats['uniformPalette']==(not force) and stats['skinActors']==22,stats
   assert a[2]['fences']['enabled'] and not a[2]['fences']['failed'] and a[2]['fences']['peak']<=2,a[2]['fences']
   print('ACTUAL WEBGL2',('TEXTURE FALLBACK' if force else 'UBO'),w,'22 weighted; Freeze, Film and exact gameplay and stats; queue',a[2]['fences'],flush=True)
  b.close()
