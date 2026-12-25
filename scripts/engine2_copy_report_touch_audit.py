"""Verify copying current local diagnostics and honest fallback via actual touch."""
import json,mimetypes,os
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
BASE='https://pab55.github.io/Pocket-General-/'
root=Path(__file__).resolve().parents[1]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--disable-gpu'])
 for w,h in [(320,658),(390,844)]:
  for fallback in (False,True):
   c=b.new_context(viewport={'width':w,'height':h},is_mobile=True,has_touch=True,permissions=['clipboard-read','clipboard-write'],service_workers='block')
   if fallback:c.add_init_script("Object.defineProperty(navigator,'clipboard',{value:{writeText(){return Promise.reject(new Error('Permission denied'));}}});")
   def route(q):
    if not q.request.url.startswith(BASE):return q.abort()
    f=urlsplit(q.request.url[len(BASE):]).path or 'index.html'
    try:q.fulfill(status=200,body=(root/f).read_bytes(),content_type=mimetypes.guess_type(f)[0] or 'application/octet-stream')
    except OSError:q.abort()
   c.route('**/*',route);p=c.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
   p.goto(BASE+'?drive3d=1&engine2surface=regular&drivepacing=fixed',wait_until='domcontentloaded')
   p.get_by_text('Drive pacing check',exact=True).tap()
   # Copy after a genuine live handoff to exercise current report, not stale text.
   for label in ['RUN BALL','ZONE','INSIDE ZONE','RIGHT']:p.get_by_role('button',name=label,exact=True).tap()
   p.get_by_role('button',name='SNAP BALL',exact=True).tap()
   p.get_by_role('button',name='TEACH TAPE',exact=True).wait_for(timeout=30000)
   p.get_by_role('button',name='Copy drive report',exact=True).tap()
   report=p.locator('#vengine2qualification').inner_text()
   if fallback:
    assert p.get_by_text('Clipboard unavailable. Select and copy the report text.',exact=True).is_visible()
    assert p.evaluate('String(window.getSelection())').strip()==report.strip()
   else:
    p.get_by_text('Copied report. Paste it into your message.',exact=True).wait_for(timeout=10000)
    assert p.evaluate('navigator.clipboard.readText()').strip()==report.strip()
   assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+2') and not errors,errors
   print(json.dumps({'width':w,'fallback':fallback,'copyExact':True,'noOverflow':True}),flush=True)
   c.close()
 b.close()
