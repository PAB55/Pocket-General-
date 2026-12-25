"""Mobile-sized Chromium only. Actual touch and viewport layout, no native FPS claim."""
import json,mimetypes,os,sys
from pathlib import Path
from datetime import datetime,timezone
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
adjustments=os.getenv('PG_LANDSCAPE_ADJUSTMENTS')=='1'
root=Path(sys.argv[1]).resolve() if len(sys.argv)>1 else Path(__file__).resolve().parents[1]
candidate=(root/'index.html').read_text().find('/* Compact landscape viewport')>=0
sys.path.insert(0,str(root/'scripts'))
import engine2_skinned_team_touch_audit as shared
base='https://pab55.github.io/Pocket-General-/'
raw=(root/'index.html').read_text();i=raw.rindex('})();');html=raw[:i]+shared.HOOK+raw[i:]
def measure(p):
 return p.evaluate("""()=>{let x=freezeTest(), rect=id=>{let e=document.querySelector(id),r=e?.getBoundingClientRect();return r?{x:r.x,y:r.y,w:r.width,h:r.height,bottom:r.bottom}:null};return {...x,scrollY,documentWidth:document.documentElement.scrollWidth,actions:rect('#vactions'),targetsRect:rect('#vtargets')};}""")
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 rows=[]
 for w,h,three,rotate in ([(667,375,False,False),(844,390,True,False)] if adjustments else [(844,390,False,False),(844,390,True,False),(667,375,False,False),(667,375,True,False),(390,844,False,True),(390,844,True,True),(320,658,False,False),(390,844,True,False)]):
  ctx=b.new_context(viewport={'width':w,'height':h},is_mobile=True,has_touch=True,device_scale_factor=2,service_workers='block')
  def route(q):
   if not q.request.url.startswith(base):return q.abort()
   n=urlsplit(q.request.url[len(base):]).path or 'index.html'
   if n.startswith('data/scenarios/'):return q.abort()
   try:q.fulfill(status=200,body=html if n=='index.html' else (root/n).read_bytes(),content_type=mimetypes.guess_type(n)[0] or 'application/octet-stream')
   except OSError:q.abort()
  ctx.route('**/*',route);p=ctx.new_page();err=[];p.on('pageerror',lambda e:err.append(str(e)));p.clock.set_fixed_time(datetime(2026,12,25,18,tzinfo=timezone.utc))
  q='?engine2=1&engine2surface=shared&engine2mesh=resident&engine2asset=skinnedteam' if three else ''
  p.goto(base+q,wait_until='domcontentloaded');p.wait_for_function("freezeTest().phase==='pre'&&freezeTest().settled")
  if three:
   p.wait_for_function("freezeTest().backend==='gpu-engine2-preview'",timeout=20000)
   assert p.evaluate('residentStats().team') is True
  before=measure(p)
  if candidate and os.getenv('AUDIT_SCREENSHOTS'):p.screenshot(path=str(Path(os.environ['AUDIT_DIR'])/f'{w}-{h}-{three}-pre.png'))
  if candidate and w>h:
   assert before['field']['y']>=0 and before['field']['y']+before['field']['h']<=h+2,before
   assert before['documentWidth']==w,before
   p.get_by_role('button',name='Play adjustments').tap()
   assert p.locator('#vadjust').is_visible()
   assert all(x in p.locator('#vadjust').inner_text() for x in ('MOTION','AUDIBLE','PROTECTION','HOT ROUTE'))
   print('PRE ADJUSTMENTS preserved',flush=True)
   if adjustments:
    p.get_by_role('button',name='MOTION',exact=True).tap()
    p.wait_for_function("freezeTest().phase==='motion'",timeout=5000)
    motion=measure(p);assert motion['field']['y']>=-2 and motion['field']['y']+motion['field']['h']<=h+2,motion
    p.wait_for_function("freezeTest().phase==='pre'&&freezeTest().settled",timeout=30000)
    assert 'Formation set' in p.locator('#vmsg').inner_text()
    p.get_by_role('button',name='Play adjustments').tap()
    concept=p.locator('#vconcept').inner_text();p.get_by_role('button',name='AUDIBLE',exact=True).tap()
    assert p.locator('#vconcept').inner_text()!=concept
    print('MOTION and AUDIBLE verified',flush=True)
   else:p.get_by_role('button',name='Play adjustments').tap()
  p.evaluate('armFreezeTest',1.05);p.get_by_role('button',name='SNAP BALL',exact=True).tap();p.wait_for_function("freezeTest().ready&&freezeTest().phase==='live'",timeout=30000)
  live=measure(p)
  if candidate and os.getenv('AUDIT_SCREENSHOTS'):p.screenshot(path=str(Path(os.environ['AUDIT_DIR'])/f'{w}-{h}-{three}-live.png'))
  targets=[x for x in live['targets'] if 0<x['x']<live['screen']['w'] and 0<x['y']<live['screen']['h']]
  field=live['field'];visible=field['y']>=-2 and field['y']+field['h']<=live['screen']['h']+2
  if candidate and w>h:assert visible and len(targets)==len(live['targets']) and len(targets)>=5,live
  if targets:
   t=next((x for x in targets if x['i']==0),targets[0]);p.touchscreen.tap(t['x'],t['y'])
  else:
   t={'i':0};p.locator('#vtargets button[data-receiver="0"]').tap()
  p.wait_for_function("freezeTest().phase==='choose'",timeout=15000);held=measure(p);assert held['release']==held['t']==1.05 and held['pick']==t['i']
  if rotate:p.set_viewport_size({'width':844,'height':390})
  p.wait_for_timeout(250);after=measure(p)
  if candidate and (rotate or w>h):assert after['field']['y']>=-2 and after['field']['y']+after['field']['h']<=after['screen']['h']+2,after
  if rotate and candidate:
   p.set_viewport_size({'width':w,'height':h});p.wait_for_timeout(250);back=measure(p);assert back['release']==back['t']==1.05 and back['pick']==t['i'],back
   p.set_viewport_size({'width':844,'height':390});p.wait_for_timeout(250)
  assert after['release']==after['t']==1.05 and after['pick']==t['i']
  p.locator('#vactions [data-pass-style=touch]').tap();p.evaluate('releaseHeldClock()');p.wait_for_function("freezeTest().phase==='post'",timeout=45000)
  fin=measure(p);assert fin['record']['i']==t['i'] and fin['record']['type']=='touch' and not err,err
  p.get_by_role('button',name='Compare every throw').tap();assert p.get_by_role('region',name='Every throw at your release').locator('button[data-pass-type]').count()==15
  row={'viewport':[w,h],'3d':three,'rotatedDuringFreeze':rotate,'preField':before['field'],'liveField':field,'fullFieldVisible':visible,'canvasTargetsVisible':len(targets),'afterFreezeField':after['field'],'afterViewport':after['screen'],'documentWidth':after['documentWidth'],'backend':fin['active'],'result':fin['record'],'errors':err}
  if candidate and (w>h or rotate) and not adjustments:
   p.get_by_role('button',name='BACK TO GRADE').tap()
   p.get_by_role('button',name='NEXT SNAP',exact=True).tap();p.wait_for_function("freezeTest().phase==='pre'&&freezeTest().settled");p.wait_for_timeout(300)
   nxt=measure(p)
   print('NEXT PRE',nxt['field'],flush=True)
   assert nxt['field']['y']>=-2 and nxt['field']['y']+nxt['field']['h']<=nxt['screen']['h']+2,nxt
   p.evaluate('armFreezeTest',1.05);p.get_by_role('button',name='SNAP BALL',exact=True).tap();p.wait_for_function("freezeTest().ready&&freezeTest().phase==='live'",timeout=30000)
   nxt=measure(p);assert nxt['field']['y']>=-2 and nxt['field']['y']+nxt['field']['h']<=nxt['screen']['h']+2,nxt
   tt=next(x for x in nxt['targets'] if x['i']==0);p.touchscreen.tap(tt['x'],tt['y']);p.wait_for_function("freezeTest().phase==='choose'")
   assert p.evaluate('freezeTest().t')==1.05
   p.locator('#vactions [data-pass-style=bullet]').tap();p.evaluate('releaseHeldClock()');p.wait_for_function("freezeTest().phase==='post'",timeout=45000)
   assert p.evaluate('freezeTest().record.type')=='bullet' and not err,err
   p.get_by_role('button',name='Compare every throw').tap();assert p.get_by_role('region',name='Every throw at your release').locator('button[data-pass-type]').count()==15
   row['nextSnap']=p.evaluate('freezeTest().record')
  rows.append(row);print(json.dumps(row),flush=True);Path(os.environ.get('AUDIT_DIR','/tmp'),('candidate' if candidate else 'baseline')+'-landscape.json').write_text(json.dumps(rows,indent=2));ctx.close()
 b.close()
