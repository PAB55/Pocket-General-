"""Actual matched original football model silhouette at mobile field scale.
Software Chromium: no native GPU timing conclusion. No physics or control changes."""
import json,os,sys
from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image,ImageChops,ImageStat
import engine2_padded_anatomy_touch_audit as s
ROOT=Path(__file__).resolve().parents[1];BASE=Path(sys.argv[1]);OUT=Path(os.environ['AUDIT_DIR']);OUT.mkdir(parents=True,exist_ok=True)
os.environ['SNAPS']='1';modern=os.environ.get('MODERN')=='1'
if modern:
 original=s.create
 def create(b,w,query,root=ROOT,**kwargs):return original(b,w,query+'&engine2gpu=webgl2&engine2queue=2',root=root,**kwargs)
 s.create=create
 # Wait for an available native presentation slot before seeking exact release.
 a=s.HOOK.index('draw=function(){');b=s.HOOK.index('window.armFreezeTest=',a)
 s.HOOK=s.HOOK[:a]+'''draw=function(){
 if(auditArm!==null&&!auditReady&&phase==='live'&&!physicsPending&&t>=auditArm&&(engine2TickGate||gpuLayers?.batch?.canPresent?.())){
  auditReady=true;t=auditArm;playbackStamp=performance.now()+120000;const out=drawOriginal();auditActive.add(performanceBackend());queueMicrotask(()=>cancelAnimationFrame(raf));return out;
 }
 const out=drawOriginal();if(['live','flight','yac','scramble'].includes(phase))auditActive.add(performanceBackend());return out;
};\n'''+s.HOOK[b:]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
 for w in ([390] if modern else [320,390]):
  result={}
  for mode in ('original','anatomy') if w==320 else ('anatomy','original'):result[mode]=s.play(b,w,mode,root=BASE if mode=='original' else ROOT)
  a,c=result['original'],result['anatomy'];assert a[0]['field']==c[0]['field'] and a[1]==c[1]
  for r in [a,c]:assert r[2]['stats']['skinActors']==22
  if modern:assert all(r[2]['stats']['nativeWebGL2'] and r[2]['stats']['uniformPalette'] for r in [a,c])
  for stage in ['pre-exact','live-exact','release-film','catch-film']:
   x,y=[Image.open(OUT/f'{m}-{w}-{stage}.png').convert('RGB') for m in ('original','anatomy')];assert x.size==y.size
   diff=ImageChops.difference(x,y);print('PIXELS',w,stage,ImageStat.Stat(diff).mean,diff.getbbox(),flush=True)
  (OUT/f'silhouette-{w}.json').write_text(json.dumps(result,indent=2));print('MATCHED',w,'modern',modern,'exact Freeze/physics/EPA/stats/Film, all 22 same mesh budget',flush=True)
 if not modern and os.getenv('TEST_FALLBACK')=='1':
  _,r,stats=s.play(b,320,'team',novtf=True);assert not stats['team'] and stats['skinned'];print('FALLBACK',r[0]['record'],flush=True)
 b.close()
