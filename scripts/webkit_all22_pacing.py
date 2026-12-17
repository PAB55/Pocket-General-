import json,mimetypes,os,sys
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
base='https://pab55.github.io/Pocket-General-/'
src=Path(os.environ.get('PG_REPO_ROOT',Path(__file__).resolve().parents[1])).resolve()
raw=(src/'index.html').read_text(); i=raw.rindex('})();')
hook="""
window.webkitAudit=()=>({phase,t,mode,helmet,setting:liveResolution,actual:lastLiveSurface,canvas:[cv.width,cv.height],snap:sessionStats.snaps,epa:record?.epa?.value,result:record?.result,gain:record?.gain,release:record?.release,benchmark:record?.benchmark?.best?.decisionValue,stats:window.PGPerf.snapshot()});
let auditChosen=false;
const realDraw=draw;
draw=function(){
 try{return realDraw();}finally{
 if(!auditChosen&&phase==='live'&&t>=1.34){
  auditChosen=true;
  queueMicrotask(()=>{if(phase==='live'){t=1.34;choose(1);document.querySelector('#vactions [data-pass-style=touch]')?.click();}});
 }}
};
window.auditNext=forced=>{auditChosen=false;if(forced){mobileDensityCap=2.5;resolutionDirty=true;draw();}};
"""
html=raw[:i]+hook+raw[i:]
order=['auto','low','low','auto'] if len(sys.argv)==1 else sys.argv[1:]
def action(p,name):return p.locator('#vactions').get_by_role('button',name=name,exact=True)
def setting(p,opened):
 if p.locator('#vgamesettings').evaluate('(x)=>x.open')!=opened:p.locator('#vgamesettings > summary').tap()
with sync_playwright() as pw:
 b=pw.webkit.launch()
 for k,mode in enumerate(order):
  c=b.new_context(viewport={'width':390,'height':844},device_scale_factor=3,is_mobile=True,has_touch=True,service_workers='block',locale='en-US',timezone_id='America/New_York')
  def route(r):
   if not r.request.url.startswith(base):return r.abort()
   f=urlsplit(r.request.url[len(base):]).path or 'index.html'
   try:r.fulfill(status=200,body=html if f=='index.html' else (src/f).read_bytes(),content_type=mimetypes.guess_type(f)[0] or 'application/octet-stream')
   except OSError:r.abort()
  c.route('**/*',route)
  p=c.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
  p.goto(base,wait_until='domcontentloaded',timeout=20000)
  assert p.evaluate('webkitAudit().mode')=='daily'
  setting(p,True)
  if not p.locator('#vperfreport').is_visible():p.get_by_text('PERFORMANCE DIAGNOSTICS',exact=True).tap()
  p.locator('#vliveresolution').select_option(mode)
  p.locator('#vperfreset').tap()
  setting(p,False)
  results=[]
  for j in range(1,6):
   p.evaluate('auditNext(true)')
   action(p,'SNAP BALL').tap()
   p.wait_for_function("n=>webkitAudit().phase==='post'&&webkitAudit().snap===n",arg=j,timeout=25000)
   r=p.evaluate('webkitAudit()')
   assert r['release']==1.34 and r['epa'] is not None and r['result'] is not None,r
   assert not r['helmet'] and not errors,(r,errors)
   results.append(r)
   if j<5:action(p,'NEXT SNAP').tap()
  p.get_by_role('button',name='Compare every throw',exact=True).tap()
  film=p.get_by_role('region',name='Every throw at your release').locator('button[data-pass-type]').count()
  assert film==15,film
  action(p,'BACK TO GRADE').tap()
  setting(p,True)
  if not p.locator('#vperfreport').is_visible():p.get_by_text('PERFORMANCE DIAGNOSTICS',exact=True).tap()
  p.locator('#vperfreport').tap()
  report=p.locator('#vperfoutput').inner_text()
  assert 'V6.96' in report and 'Last active draw:' in report,report
  print(json.dumps({'run':k+1,'mode':mode,'webkit':b.version,'devicePixelRatio':p.evaluate('devicePixelRatio'),'userAgent':p.evaluate('navigator.userAgent'),'film':film,'results':results,'report':report}),flush=True)
  c.close()
 b.close()
