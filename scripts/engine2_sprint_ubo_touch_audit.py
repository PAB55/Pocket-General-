"""Same original readable-kit shader on actual WebGL1 and WebGL2 UBO."""
import os,json
from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image,ImageChops,ImageStat
import engine2_readable_art_touch_audit as s
ROOT=Path(__file__).resolve().parents[1]
OUT=Path(os.environ['AUDIT_DIR']);OUT.mkdir(parents=True,exist_ok=True)
# Hold release before issuing its one draw in the bounded native queue.
a=s.HOOK.index('draw=function(){');b=s.HOOK.index('window.armFreezeTest=',a)
s.HOOK=s.HOOK[:a]+'''draw=function(){
 if(auditArm!==null&&!auditReady&&phase==='live'&&!physicsPending&&t>=auditArm&&(engine2TickGate||gpuLayers?.batch?.canPresent?.())){
  auditReady=true;t=auditArm;playbackStamp=performance.now()+120000;
  const out=drawOriginal();auditActive.add(performanceBackend());queueMicrotask(()=>cancelAnimationFrame(raf));return out;
 }
 const out=drawOriginal();if(['live','flight','yac','scramble'].includes(phase))auditActive.add(performanceBackend());return out;
};\n'''+s.HOOK[b:]
s.HOOK=s.HOOK.replace('perf:window.PGPerf?.snapshot()','fences:gpuLayers?.batch?.fenceStats||null,perf:window.PGPerf?.snapshot()')
original=s.create
modern=False
def create(b,w,q,root=ROOT,**kw):
 if modern:q+='&engine2gpu=webgl2&engine2queue=2'
 return original(b,w,q,root=root,**kw)
s.create=create
if __name__=='__main__':
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
  for w in (320,390):
   result={}
   for mode in (('original','readable') if w==320 else ('readable','original')):
    modern=mode=='readable';result[mode]=s.play(b,w,mode,root=ROOT)
   a,z=result['original'],result['readable'];assert a[0]['field']==z[0]['field'] and a[1]==z[1],(a,z)
   assert z[2]['stats']['nativeWebGL2'] and z[2]['stats']['uniformPalette'] and z[2]['stats']['skinActors']==22
   assert z[2]['fences']['enabled'] and not z[2]['fences']['failed'] and z[2]['fences']['peak']<=2,z[2]['fences']
   for stage in ['pre-exact','live-exact','release-film','catch-film']:
    im1,im2=[Image.open(OUT/f'{m}-{w}-{stage}.png').convert('RGB') for m in ('original','readable')]
    assert im1.size==im2.size
    d=ImageChops.difference(im1,im2);stat=ImageStat.Stat(d)
    print('PIXELS',w,stage,stat.mean,d.getbbox(),flush=True)
    # Live scoreboard clock text may update at a different wall time.
    # Field/player/controls screenshot below the scoreboard is still gated.
    diffField=d.crop((0,100,d.width,d.height))
    assert max(ImageStat.Stat(diffField).mean)<.05,(w,stage,d.getbbox(),diffField.getbbox())
   (OUT/f'ubo-compare-{w}.json').write_text(json.dumps(result,indent=2))
   print('MATCHED',w,'actual UBO/GL1 same readable shader, exact physics, EPA, Freeze, Film Room',flush=True)
  b.close()
