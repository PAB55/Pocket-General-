"""Actual touchscreen helmet scan/drag and Freeze over portrait/landscape; no device FPS claim."""
import json,mimetypes,os,sys
from pathlib import Path
from datetime import datetime,timezone
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
root=Path(sys.argv[1]).resolve() if len(sys.argv)>1 else Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root/'scripts'))
import engine2_skinned_team_touch_audit as shared
base='https://pab55.github.io/Pocket-General-/'
raw=(root/'index.html').read_text();i=raw.rindex('})();')
html=raw[:i]+shared.HOOK+'''
window.auditHelmetView=()=>({pan,logical:[W,H]});
window.auditHelmetFrame=()=>draw();
'''+raw[i:]
def measure(p):
 return p.evaluate("""()=>{let x=freezeTest(),rect=id=>{let e=document.querySelector(id),r=e?.getBoundingClientRect();return r?{x:r.x,y:r.y,w:r.width,h:r.height,bottom:r.bottom}:null};return {...x,...auditHelmetView(),camera:document.querySelector('#pg5').dataset.camera,scrollY,documentWidth:document.documentElement.scrollWidth,scan:rect('#vhelmetscan'),scanHidden:document.querySelector('#vhelmetscan').hidden,tools:rect('#vfieldtools'),actions:rect('#vactions'),canvasIntrinsic:[document.querySelector('#vfield').width,document.querySelector('#vfield').height]};}""")
def fits(a,f='field'):
 r=a[f];return r['y']>=-2 and r['y']+r['h']<=a['screen']['h']+2 and r['x']>=-2 and r['x']+r['w']<=a['screen']['w']+2
def landscape(a):
 if a['screen']['w']>a['screen']['h']:
  assert fits(a) and a['documentWidth']==a['screen']['w'] and a['scrollY']<=2,a
  f=a['field'];assert abs(f['w']/f['h']-a['logical'][0]/a['logical'][1])<.025,a
  if not a['scanHidden']:assert fits(a,'scan'),a
def scan(p):
 for label,angle in [('Look left',-17),('Look right',17),('Center',0)]:
  b=p.get_by_role('button',name=label,exact=True);b.tap()
  assert b.get_attribute('aria-pressed')=='true'
  assert p.evaluate('auditHelmetView().pan')==angle
  if p.evaluate('freezeTest().phase')=='live':p.evaluate('auditHelmetFrame()')
def swipe(c,p):
 a=measure(p);f=a['field'];x=f['x']+f['w']*.5;y=f['y']+f['h']*.42
 dev=c.new_cdp_session(p)
 for typ,pts in [('touchStart',[{'x':x,'y':y}]),('touchMove',[{'x':x+f['w']*.18,'y':y}]),('touchEnd',[])]:
  dev.send('Input.dispatchTouchEvent',{'type':typ,'touchPoints':pts})
 p.wait_for_timeout(300);assert p.evaluate('auditHelmetView().pan')<-3,measure(p)
 assert p.evaluate('freezeTest().phase') in ('pre','live') and p.evaluate('freezeTest().pick')==-1
 btn=p.get_by_role('button',name='Center',exact=True);box=btn.bounding_box();assert box
 x=box['x']+box['width']/2;y=box['y']+box['height']/2
 dev.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x,'y':y}]})
 dev.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
 p.wait_for_function('auditHelmetView().pan===0',timeout=5000);dev.detach()
 if p.evaluate('freezeTest().phase')=='live':p.evaluate('auditHelmetFrame()')
def target_at(p,a,preferred=2):
 f=a['field'];iw,ih=a['logical'];ratio=iw/ih
 dw=min(f['w'],f['h']*ratio);dh=min(f['h'],f['w']/ratio)
 points=[{**x,'x':f['x']+(f['w']-dw)/2+(x['x']-f['x'])*dw/f['w'],'y':f['y']+(f['h']-dh)/2+(x['y']-f['y'])*dh/f['h']} for x in a['targets']]
 pts=[x for x in points if 0<x['x']<a['screen']['w'] and 0<x['y']<a['screen']['h'] and p.evaluate('x=>document.elementFromPoint(x.x,x.y)?.id==="vfield"',x)]
 assert pts,(a,points)
 return next((x for x in pts if x['i']==preferred),pts[0])
def rotate(p,w,h):
 p.set_viewport_size({'width':w,'height':h});p.wait_for_timeout(250);return measure(p)
rows=[]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 for w,h,land_w,land_h,when in [(844,390,844,390,'choose-out'),(667,375,667,375,'choose-out'),(390,844,844,390,'live'),(320,658,667,375,'choose')]:
  c=b.new_context(viewport={'width':w,'height':h},is_mobile=True,has_touch=True,device_scale_factor=2,service_workers='block')
  def route(q):
   if not q.request.url.startswith(base):return q.abort()
   f=urlsplit(q.request.url[len(base):]).path or 'index.html'
   if f.startswith('data/scenarios/'):return q.abort()
   try:q.fulfill(status=200,body=html if f=='index.html' else (root/f).read_bytes(),content_type=mimetypes.guess_type(f)[0] or 'application/octet-stream')
   except OSError:q.abort()
  c.route('**/*',route);p=c.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.clock.set_fixed_time(datetime(2026,12,25,18,tzinfo=timezone.utc))
  p.goto(base,wait_until='domcontentloaded');p.wait_for_function("freezeTest().phase==='pre'&&freezeTest().settled")
  p.locator('#vcam').tap();p.wait_for_function("document.querySelector('#pg5').dataset.camera==='helmet'");p.wait_for_timeout(200)
  landscape(measure(p));scan(p);swipe(c,p)
  pre=measure(p)
  p.evaluate('armFreezeTest',1.05);p.get_by_role('button',name='SNAP BALL',exact=True).tap();p.wait_for_function("freezeTest().ready&&freezeTest().phase==='live'",timeout=30000)
  live=measure(p);landscape(live);assert fits(live,'scan')
  if when=='live':
   live=rotate(p,land_w,land_h);print('LIVE ROTATE',w,live['field'],live['scrollY'],flush=True);landscape(live)
   assert live['t']==1.05 and live['phase']=='live' and live['pick']==-1
   p.evaluate('auditHelmetFrame()')
  scan(p);swipe(c,p);a=measure(p);landscape(a)
  target=target_at(p,a);p.touchscreen.tap(target['x'],target['y']);p.wait_for_function("freezeTest().phase==='choose'",timeout=15000)
  held=measure(p);assert held['release']==held['t']==1.05 and held['pick']==target['i']
  if when=='choose-out':
   a=rotate(p,390 if w==844 else 320,844 if w==844 else 658);assert a['release']==a['t']==1.05 and a['pick']==target['i']
   a=rotate(p,land_w,land_h);print('CHOOSE OUT BACK',w,a['field'],a['scrollY'],flush=True)
  elif when=='choose':
   a=rotate(p,land_w,land_h);print('CHOOSE ROTATE',w,a['field'],a['scrollY'],flush=True)
  else:
   a=rotate(p,w,h);assert a['release']==a['t']==1.05 and a['pick']==target['i']
   a=rotate(p,land_w,land_h)
  landscape(a);assert a['release']==a['t']==1.05 and a['pick']==target['i'] and a['scanHidden']
  p.locator('#vactions [data-pass-style=touch]').tap();p.evaluate('releaseHeldClock()');p.wait_for_function("freezeTest().phase==='post'",timeout=45000)
  final=measure(p);assert final['record']['i']==target['i'] and final['record']['type']=='touch'
  p.get_by_role('button',name='Compare every throw').tap();assert p.get_by_role('region',name='Every throw at your release').locator('button[data-pass-type]').count()==15
  p.get_by_role('button',name='BACK TO GRADE').tap()
  p.get_by_role('button',name='NEXT SNAP',exact=True).tap();p.wait_for_function("freezeTest().phase==='pre'&&freezeTest().settled",timeout=30000);p.wait_for_timeout(300)
  nxt=measure(p);assert nxt['camera']=='helmet' and nxt['timing']=='freeze';landscape(nxt)
  p.evaluate('armFreezeTest',1.05);p.get_by_role('button',name='SNAP BALL',exact=True).tap();p.wait_for_function("freezeTest().ready&&freezeTest().phase==='live'",timeout=30000)
  nxtLive=measure(p);landscape(nxtLive);scan(p);nxtLive=measure(p)
  try:t=target_at(p,nxtLive)
  except AssertionError:
   p.get_by_role('button',name='Look left',exact=True).tap();p.evaluate('auditHelmetFrame()');nxtLive=measure(p)
   try:t=target_at(p,nxtLive)
   except AssertionError:
    p.get_by_role('button',name='Look right',exact=True).tap();p.evaluate('auditHelmetFrame()');nxtLive=measure(p);t=target_at(p,nxtLive)
  p.touchscreen.tap(t['x'],t['y']);p.wait_for_timeout(200)
  if p.evaluate("freezeTest().phase")!='choose':
   print('SECOND TAP DID NOT SELECT',w,t,measure(p),flush=True)
   p.screenshot(path='/tmp/pg133-second-failure.png')
  p.wait_for_function("freezeTest().phase==='choose'",timeout=3000);assert p.evaluate('freezeTest().release')==1.05
  p.locator('#vactions [data-pass-style=bullet]').tap();p.evaluate('releaseHeldClock()');p.wait_for_function("freezeTest().phase==='post'",timeout=45000)
  second=measure(p);assert second['record']['i']==t['i'] and second['record']['type']=='bullet'
  assert not errors,errors
  row={'viewport':[w,h],'rotation':when,'initialPre':pre['field'],'first':final['record'],'nextPre':nxt['field'],'second':second['record'],'errors':errors}
  rows.append(row);print(json.dumps(row),flush=True)
  Path(os.environ.get('PG_AUDIT_JSON','/tmp/helmet-full-audit.json')).write_text(json.dumps(rows,indent=2));c.close()
 b.close()
