"""390/320px touch regression for the live delayed-back receiver affordance."""
import mimetypes
import os
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
base='https://pab55.github.io/Pocket-General-/'
src=Path(__file__).resolve().parents[1]; raw=(src/'index.html').read_text(); i=raw.rindex('})();')
html=raw[:i]+'''
window.qa=()=>({phase,t,release,pick,extended,pending:!!physicsPending,settled:!preShift,
aud,concept:s[0],coverage:s[5],motion:motionLog.length,tags:receiverTags.map(({i,label,x,y,waiting})=>({i,label,x,y,waiting})),
elig:ids.map((_,i)=>availableReceiver(i,t)),range:[W,H],type:record?.type,result:record?.result,passStyle});
'''+raw[i:]
def route(q):
 if not q.request.url.startswith(base):return q.abort()
 f=urlsplit(q.request.url[len(base):]).path or 'index.html'
 try:q.fulfill(body=html if f=='index.html' else (src/f).read_bytes(),content_type=mimetypes.guess_type(f)[0] or 'application/octet-stream')
 except OSError:q.abort()
def wait(p,cond): p.wait_for_function(f'()=>{{const x=qa();return {cond}}}',timeout=10000)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--disable-gpu'])
 for width,chip in ((320,True),(390,True),(390,False)):
  c=b.new_context(viewport={'width':width,'height':844 if width==390 else 658},is_mobile=True,has_touch=True,device_scale_factor=2,service_workers='block')
  c.route('**/*',route)
  p=c.new_page();p.set_default_timeout(8000);err=[];p.on('pageerror',lambda e:err.append(str(e)))
  p.goto(base,wait_until='domcontentloaded')
  p.locator('#vgamesettings > summary').tap()
  p.locator('#vmode').select_option('cover4practice')
  if not p.locator('#vthrowtiming').is_visible():p.locator('#vgamesettings > summary').tap()
  p.locator('#vthrowtiming').select_option('continuous')
  button=lambda s:p.get_by_role('button',name=s,exact=True)
  menu=p.locator('#vplaymenu')
  def open_menu():
   if menu.get_attribute('aria-expanded')=='false':menu.tap()
  if chip:
   open_menu();button('PROTECTION').tap();button('CHECK / RELEASE').tap()
   assert p.evaluate('qa().passStyle')=='chip'
  else:
   pre=p.evaluate('qa()');open_menu();button('AUDIBLE').tap(); change=p.evaluate('qa()')
   assert change['aud']==pre['aud']+1 and change['concept']!=pre['concept'] and change['coverage']==pre['coverage']
   open_menu();button('MOTION').tap();wait(p,"x.phase==='pre'&&x.settled&&x.motion===1&&x.tags.length===5")
   pre=p.evaluate('qa()');assert {x['label'][0] for x in pre['tags']}==set('12345')
   assert all(0<=t['x']<=pre['range'][0] and 0<=t['y']<=pre['range'][1] for t in pre['tags'])
  button('SNAP BALL').tap()
  wait(p,"x.phase==='live'&&x.t>.15&&x.t<.72")
  first=p.evaluate('qa()')
  rb=p.locator('#vtargets [data-receiver="4"]')
  if chip:
   assert not first['elig'][4] and rb.is_disabled() and 'WAIT' in rb.get_attribute('aria-label'),first
   assert next(tag for tag in first['tags'] if tag['i']==4)['waiting'],first
   print('EARLY shown unavailable',width,first['t'],flush=True)
  assert p.locator('[data-trajectory=touch]').is_disabled()
  p.locator('[data-qb-move="1"]').tap();wait(p,"x.phase==='live'&&x.extended&&!x.pending")
  after=p.evaluate('qa()')
  if chip:
   wait(p,"x.phase==='live'&&x.elig[4]&&x.tags.find(t=>t.i===4&&!t.waiting)");assert rb.is_enabled() and 'WAIT' not in rb.get_attribute('aria-label'),p.evaluate('qa()')
  else:
   assert first['elig']==after['elig']==[True]*5
  i=4 if chip else 1
  p.locator(f'#vtargets [data-receiver="{i}"]').tap()
  select=p.evaluate('qa()');assert select['phase']=='live' and select['pick']==i,select
  wait(p,f"x.t>{select['t']+.1}&&x.phase==='live'")
  p.locator('[data-trajectory=touch]').tap()
  wait(p,"x.phase==='post'")
  out=p.evaluate('qa()');assert out['extended'] and out['pick']==i and out['type']=='touch' and out['release']>select['t'] and not err,(out,err)
  print('PASS',width,chip,'before',first['t'],first['elig'],'after roll',after['t'],after['elig'],'select',select['t'],'release',out['release'],out['result'],flush=True)
  c.close()
 b.close()
