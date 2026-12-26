"""Final movement+shader composition; actual 320/390 touchscreen, same physical records."""
import os,json
from pathlib import Path
from playwright.sync_api import sync_playwright
import engine2_modern_art_touch_audit as shared
ROOT=Path(__file__).resolve().parents[1];REF=Path(os.environ['BASELINE_RECEIPT'])
OUT=Path(os.environ['AUDIT_DIR']);OUT.mkdir(parents=True,exist_ok=True)
create=shared.create
def run(b,w,modern=False):
 def wrap(browser,width,query,root=ROOT,**kw):
  return create(browser,width,query+('&engine2gpu=webgl2&engine2queue=2' if modern else ''),root,**kw)
 shared.create=wrap
 a=shared.play(b,w,'art',ROOT)
 ref=json.load(open(REF/f'world-foot-{w}.json'))['original']
 assert a[1]==ref[1],(a[1],ref[1])
 assert a[2]['team'] and a[2]['stats']['skinActors']==22,a[2]
 if modern:assert a[2]['stats']['uniformPalette'],a[2]
 print('MATCHED COMBINED',w,'WEBGL2' if modern else 'WEBGL1','22 weighted; identical catch EPA grade stats',flush=True)
 return a
if __name__=='__main__':
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
  for w in (320,390):
   r=run(b,w);(OUT/f'combined-{w}.json').write_text(json.dumps(r,indent=2))
  # WebGL2 needs single-draw held release setup for bounded queue.
  a=shared.HOOK.index('draw=function(){');b0=shared.HOOK.index('window.armFreezeTest=',a)
  shared.HOOK=shared.HOOK[:a]+'''draw=function(){
 if(auditArm!==null&&!auditReady&&phase==='live'&&!physicsPending&&t>=auditArm&&(engine2TickGate||gpuLayers?.batch?.canPresent?.())){
  auditReady=true;t=auditArm;playbackStamp=performance.now()+120000;
  const out=drawOriginal();auditActive.add(performanceBackend());queueMicrotask(()=>cancelAnimationFrame(raf));return out;
 }
 const out=drawOriginal();if(['live','flight','yac','scramble'].includes(phase))auditActive.add(performanceBackend());return out;
};
'''+shared.HOOK[b0:]
  r=run(b,390,True);(OUT/'combined-390-webgl2.json').write_text(json.dumps(r,indent=2))
  b.close()
