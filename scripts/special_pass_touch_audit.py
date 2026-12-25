"""Actual mobile-size Freeze selection for player screen and play action, genuine worker and Film Room."""
import json,mimetypes,os
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
base='https://pab55.github.io/Pocket-General-/';src=Path(__file__).resolve().parents[1]
raw=(src/'index.html').read_text();pos=raw.rindex('})();')
html=raw[:pos]+'''
window.specialAudit=()=>({phase,t,release,pick,passStyle,concept:s[0],elig:ids.map((_,i)=>availableReceiver(i,t)),tags:receiverTags.map(({i,waiting})=>({i,waiting})),record:record&&{result:record.result,type:record.type,gain:record.gain,epa:record.epa?.value},worker:SIMULATION_WORKER_VERSION});
'''+raw[pos:]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--disable-gpu','--no-sandbox'])
 for width in (320,390):
  for style,label,receiver in [('screen','RB SCREEN',4),('fake','PLAY ACTION',1)]:
   c=b.new_context(viewport={'width':width,'height':658 if width==320 else 844},is_mobile=True,has_touch=True,device_scale_factor=2,service_workers='block')
   req=[]
   def route(q):
    if not q.request.url.startswith(base):return q.abort()
    f=urlsplit(q.request.url[len(base):]).path or 'index.html'
    if f=='engine/simulation-worker.js':req.append(q.request.url)
    try:q.fulfill(body=html if f=='index.html' else (src/f).read_bytes(),content_type=mimetypes.guess_type(f)[0] or 'application/octet-stream')
    except OSError:q.abort()
   c.route('**/*',route);p=c.new_page();err=[];p.on('pageerror',lambda e:err.append(str(e)));p.set_default_timeout(15000)
   p.goto(base,wait_until='domcontentloaded')
   p.locator('#vgamesettings > summary').tap()
   p.locator('#vmode').select_option('cover4practice')
   if not p.locator('#vthrowtiming').is_visible():p.locator('#vgamesettings > summary').tap()
   p.locator('#vthrowtiming').select_option('freeze')
   button=lambda name:p.get_by_role('button',name=name,exact=True)
   menu=p.locator('#vplaymenu')
   if menu.get_attribute('aria-expanded')=='false':menu.tap()
   button('PROTECTION').tap();button(label).tap()
   assert p.evaluate('specialAudit().passStyle')==style
   button('SNAP BALL').tap()
   p.wait_for_function("specialAudit().phase==='live'&&specialAudit().t>.08")
   before=p.evaluate('specialAudit()')
   rb=p.locator('#vtargets [data-receiver="4"]')
   if style=='screen':
    if before['t']<.55:
     assert not before['elig'][4] and rb.is_disabled() and 'WAIT' in rb.get_attribute('aria-label'),before
    p.wait_for_function("specialAudit().phase==='live'&&specialAudit().t>=.55&&specialAudit().elig[4]")
   else:
    p.wait_for_function("specialAudit().phase==='live'&&specialAudit().t>=.60")
   p.locator(f'#vtargets [data-receiver="{receiver}"]').tap()
   chosen=p.evaluate('specialAudit()');assert chosen['phase']=='choose' and chosen['pick']==receiver,chosen
   p.wait_for_timeout(200);assert p.evaluate('specialAudit().t')==chosen['t']
   p.locator('#vactions [data-pass-style=touch]').tap()
   button('TEACH TAPE').wait_for(timeout=45000)
   out=p.evaluate('specialAudit()');assert out['phase']=='post' and out['record']['type']=='touch' and out['pick']==receiver,out
   assert isinstance(out['record']['epa'],(int,float)),out
   button('Compare every throw').tap()
   assert p.get_by_role('region',name='Every throw at your release').locator('button[data-pass-type]').count()==15
   assert req and all(x.endswith('?v='+str(out['worker'])) for x in req) and not err,(req,err)
   print(json.dumps({'width':width,'style':style,'earlyTime':before['t'],'earlyEligibility':before['elig'],'freeze':chosen['t'],'outcome':out['record'],'filmOptions':15,'errors':err}),flush=True)
   c.close()
 b.close()
