"""Actual no-hook Coach designed runs, both public renderer paths."""
import os,json,mimetypes
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
base='https://pab55.github.io/Pocket-General-/?v=6.99.191&fresh=runfit178&drive3d=1&drivepacing=fixed&engine2camera=classic&'
u=urlsplit(os.getenv('HTTPS_PROXY') or os.getenv('https_proxy') or '')
proxy={'server':f'{u.scheme}://{u.hostname}:{u.port}'} if u.hostname else None
if proxy and u.username:proxy['username']=u.username
if proxy and u.password:proxy['password']=u.password
with sync_playwright() as pw:
 kw={'executable_path':os.environ['CHROMIUM_PATH'],'args':['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']}
 # Local exact source QA; no live deployment.
 b=pw.chromium.launch(**kw)
 for w,three in [(320,False),(390,True)]:
  for group,concept,side,choice in [('QUARTERBACK','ZONE READ','LEFT','GIVE TO RB'),('QUARTERBACK','POWER READ','RIGHT','QB KEEP'),('QUARTERBACK','ZONE READ','RIGHT','QB KEEP'),('QUARTERBACK','POWER READ','LEFT','GIVE TO RB')]:
   c=b.new_context(viewport={'width':w,'height':844 if w==390 else 658},is_mobile=True,has_touch=True,device_scale_factor=2,service_workers='block',ignore_https_errors=True)
   def route_request(r):
    prefix='https://pab55.github.io/Pocket-General-/'
    if not r.request.url.startswith(prefix):return r.abort()
    f=urlsplit(r.request.url[len(prefix):]).path or 'index.html'
    try:r.fulfill(body=(root/f).read_bytes(),content_type=mimetypes.guess_type(f)[0] or 'application/octet-stream')
    except OSError:r.abort()
   c.route('**/*',route_request)
   p=c.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
   p.goto(base+('engine2surface=shared&engine2mesh=resident&engine2asset=skinnedteam' if three else 'engine2surface=regular'),wait_until='domcontentloaded',timeout=45000)
   assert p.locator('#vbuildtag').text_content()=='BUILD · V6.99.192'
   if three:p.wait_for_function("document.querySelector('#vrenderstatus').textContent.includes('skinned team')",timeout=25000)
   btn=lambda name:p.get_by_role('button',name=name,exact=True)
   for label in ['RUN BALL',group,concept,side]:btn(label).tap()
   assert p.locator('#vconcept').inner_text()==concept+' '+side[0]
   btn('SNAP BALL').tap();btn(choice).wait_for(timeout=30000);btn(choice).tap();btn('TEACH TAPE').wait_for(timeout=45000)
   result=p.locator('#vcoach').inner_text();assert ('HANDOFF' if choice=='GIVE TO RB' else 'QB RUN') in result,result
   assert concept+' '+side+' · '+('RB GIVE '+side if choice=='GIVE TO RB' else 'QB KEEP '+('LEFT' if side=='RIGHT' else 'RIGHT')) in result,result
   assert p.locator('#vconcept').inner_text()==concept+' '+side[0]
   if concept=='POWER READ':assert 'backside power option approximation' in result
   btn('TEACH TAPE').tap();p.locator('#vtapeadvanced').tap();assert p.locator('#vfilm').is_visible()
   assert p.locator('#vconcept').inner_text()==concept+' '+side[0]
   btn('BACK TO GRADE').tap();btn('NEXT SNAP').tap();p.wait_for_function("document.querySelector('#pg5').dataset.phase==='pre'")
   assert not errors,errors
   print(json.dumps({'width':w,'weighted':three,'concept':concept,'side':side,'choice':choice,'actualOption':True,'film':True,'nextSnap':True,'result':result[:180],'errors':errors}),flush=True)
   c.close()
 b.close()
