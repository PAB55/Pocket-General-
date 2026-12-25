"""Verify optional edge-smoothing flag, actual WebGL context and real touch controls."""
import json, mimetypes, os
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
BASE='https://pab55.github.io/Pocket-General-/'
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 for w,h in [(320,658),(390,844)]:
  for mode in ("indexed","off","standard"):
   standard=mode=="standard"
   c=b.new_context(viewport={'width':w,'height':h},is_mobile=True,has_touch=True,device_scale_factor=2,service_workers='block')
   def route(q):
    if not q.request.url.startswith(BASE):return q.abort()
    name=urlsplit(q.request.url[len(BASE):]).path or 'index.html'
    try:q.fulfill(status=200,body=(root/name).read_bytes(),content_type=mimetypes.guess_type(name)[0] or 'application/octet-stream')
    except OSError:q.abort()
   c.route('**/*',route)
   p=c.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
   p.goto(BASE+'?drive3d=1&drivepacing=fixed&'+('engine2surface=regular&engine2aa=off' if standard else 'engine2mesh=indexed'+('&engine2aa=off' if mode=='off' else '')),wait_until='domcontentloaded')
   button=lambda label:p.get_by_role('button',name=label,exact=True)
   p.get_by_text('Drive pacing check',exact=True).tap()
   button('Read drive sample').tap()
   report=p.locator('#vengine2qualification')
   assert '3D ACTIVE-PLAY STAGES' not in report.inner_text()
   for label in ('RUN BALL','ZONE','INSIDE ZONE','RIGHT'):button(label).tap()
   button('SNAP BALL').tap()
   button('TEACH TAPE').wait_for(timeout=30000)
   button('Read drive sample').tap()
   text=report.inner_text()
   key='gpu-field' if standard else 'gpu-engine2-preview'
   assert key in text and '1 completed same-renderer snaps' in text,text
   actual=p.evaluate("document.querySelector('canvas.pg-render-layer').getContext('webgl').getContextAttributes().antialias")
   assert actual==(mode=='indexed'),(mode,actual)
   if not standard:
    assert 'WebGL edge smoothing: '+('off' if mode=='off' else 'on') in text
    link=p.get_by_role('link',name='Compare edge smoothing on' if mode=='off' else 'Compare edge smoothing off (jaggier edges)')
    assert ('engine2aa=off' in link.get_attribute('href'))==(mode=='indexed')
   else:assert 'WebGL edge smoothing:' not in text
   snap=p.evaluate('window.PGPerf.snapshot()')
   stages=snap['previewStages']
   if standard:
    assert '3D ACTIVE-PLAY STAGES' not in text and all(v is None for v in stages.values()),text
   else:
    assert '3D ACTIVE-PLAY STAGES · JS wall time, not GPU execution' in text,text
    assert all(v and v['n']>0 for v in stages.values()),stages
    assert stages['geometry']['n']==stages['packing']['n']==stages['bridge']['n']==stages['submit']['n'],stages
   button('TEACH TAPE').tap();p.locator('#vtapeskip').tap()
   button('Clear drive sample').tap()
   assert '3D ACTIVE-PLAY STAGES' not in report.inner_text()
   assert all(v is None for v in p.evaluate('window.PGPerf.snapshot().previewStages').values())
   assert not errors,errors
   print(json.dumps({'width':w,'backend':key,'mode':mode,'actualAA':actual,'stages':stages,'reportCleared':True,'errors':errors}),flush=True)
   c.close()
 b.close()
