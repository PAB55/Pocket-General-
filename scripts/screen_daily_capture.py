"""Capture user-called screen physics inputs through real Daily Five pre-snap controls."""
import json,mimetypes,os
from pathlib import Path
from datetime import datetime,timezone
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1];base='https://pab55.github.io/Pocket-General-/'
raw=(root/'index.html').read_text();i=raw.rindex('})();');html=raw[:i]+"""
window.screenDailyCapture=()=>({phase,mode,passStyle,settled:!preShift,input:structuredClone(simulationInput())});
"""+raw[i:]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--disable-gpu','--no-sandbox'])
 rows=[]
 for day in range(13,25):
  c=b.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,service_workers='block')
  def route(q):
   if not q.request.url.startswith(base):return q.abort()
   f=urlsplit(q.request.url[len(base):]).path or 'index.html'
   try:q.fulfill(body=html if f=='index.html' else (root/f).read_bytes(),content_type=mimetypes.guess_type(f)[0] or 'application/octet-stream')
   except OSError:q.abort()
  c.route('**/*',route);p=c.new_page();err=[];p.on('pageerror',lambda e:err.append(str(e)));p.clock.set_fixed_time(datetime(2026,12,day,20,tzinfo=timezone.utc))
  p.goto(base,wait_until='domcontentloaded');p.locator('#navdaily').tap()
  button=lambda n:p.get_by_role('button',name=n,exact=True)
  p.wait_for_function("screenDailyCapture().phase==='pre'&&screenDailyCapture().mode==='daily'&&screenDailyCapture().settled")
  menu=p.locator('#vplaymenu')
  if menu.get_attribute('aria-expanded')=='false':menu.tap()
  button('PROTECTION').tap();button('RB SCREEN').tap();p.wait_for_function('screenDailyCapture().settled')
  r=p.evaluate('screenDailyCapture()');assert r['phase']=='pre' and r['passStyle']=='screen' and not err,(day,r,err)
  rows.append({'day':day,'input':r['input']})
  print(day,r['input']['s'][:6],flush=True)
  Path(os.environ['AUDIT_OUTPUT']).write_text(json.dumps(rows))
  c.close()
 b.close()
