"""Shadow exact football receipt and pixels between legacy WebGL1 and native WebGL2 UBO skinning."""
import os,sys,json
from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image,ImageChops,ImageStat
import engine2_modern_art_touch_audit as s
ROOT=Path(__file__).resolve().parents[1]
BASE=Path(sys.argv[1])
OUT=Path(os.environ['AUDIT_DIR']);OUT.mkdir(parents=True,exist_ok=True)
original=s.create
def create(b,w,q,root=ROOT,**kw):
 if root==ROOT:q+='&engine2gpu=webgl2'
 return original(b,w,q,root=root,**kw)
s.create=create
if __name__=='__main__':
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
  for w in (320,390):
   result={}
   for mode in (('original','art') if w==320 else ('art','original')):
    result[mode]=s.play(b,w,mode,root=BASE if mode=='original' else ROOT)
   a,z=result['original'],result['art'];assert a[0]['field']==z[0]['field'] and a[1]==z[1],(a,z)
   assert z[2]['stats']['uniformPalette'] and z[2]['stats']['skinActors']==22
   for stage in ['pre-exact','live-exact','release-film','catch-film']:
    im1,im2=[Image.open(OUT/f'{m}-{w}-{stage}.png').convert('RGB') for m in ('original','art')]
    assert im1.size==im2.size
    d=ImageChops.difference(im1,im2);stat=ImageStat.Stat(d)
    print('PIXELS',w,stage,stat.mean,d.getbbox(),flush=True)
   (OUT/f'ubo-compare-{w}.json').write_text(json.dumps(result,indent=2))
   print('MATCHED',w,'exact physics, EPA, gameplay, Freeze, actual Film Room',flush=True)
  b.close()
