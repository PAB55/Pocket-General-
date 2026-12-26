"""Isolated status-strip accessibility/geometry checks, not simulated play results."""
import json,os,mimetypes
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
root=Path(os.environ.get('CANDIDATE_REPO',Path(__file__).resolve().parents[1]));BASE='https://pab55.github.io/Pocket-General-/'
raw=(root/'index.html').read_text();i=raw.rindex('})();');src=raw[:i]+"""
window.statusTest=(label,detail,tone)=>{if(label===null)clearPlayFeedback();else playFeedback(label,detail,tone);const el=$('vplayevent'),panel=$('vpocket'),heads=el.querySelector('strong'),small=el.querySelector('small'),a=root.querySelector('.arena').getBoundingClientRect(),b=el.getBoundingClientRect(),p=panel.getBoundingClientRect();return {visible:!el.hidden&&getComputedStyle(el).visibility==='visible',label:heads?.textContent,detail:small?.textContent,headlineFits:!heads||heads.scrollWidth<=heads.clientWidth+1,detailFits:!small||small.scrollWidth<=small.clientWidth+1,layout:[a.x,a.y,a.width,a.height,p.x,p.y,p.width,p.height],occlusion:Math.max(0,Math.min(a.right,b.right)-Math.max(a.x,b.x))*Math.max(0,Math.min(a.bottom,b.bottom)-Math.max(a.y,b.y)),eventFlag:panel.dataset.event||null,aria:el.getAttribute('aria-live'),helmet,phase,pressure:getComputedStyle($('vpockettext')).visibility,pointer:getComputedStyle(el).pointerEvents};};
"""+raw[i:]
items=[('CAUGHT','RUN AFTER CATCH','positive'),('INTERCEPTION','RETURN IN PROGRESS','negative'),('TOUCHDOWN','+35 YDS · 200/200','gold'),('PASS DEFLECTED','144/200','neutral'),('THROW AWAY','OUTSIDE TACKLE BOX · CLEAR LOFT · 120/200','neutral'),('SACK','-12 YDS · 12/200','negative')]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
 for w,h,helmet in [(320,658,False),(390,844,False),(667,375,False),(844,390,False),(390,844,True),(1280,720,False)]:
  c=b.new_context(viewport={'width':w,'height':h},has_touch=True,is_mobile=w<1000,service_workers='block');p=c.new_page();errs=[];p.on('pageerror',lambda e:errs.append(str(e)))
  def route(q):
   if not q.request.url.startswith(BASE):return q.abort()
   f=urlsplit(q.request.url[len(BASE):]).path or 'index.html'
   try:q.fulfill(body=src if f=='index.html' else (root/f).read_bytes(),content_type=mimetypes.guess_type(f)[0] or 'application/octet-stream')
   except OSError:q.abort()
  c.route('**/*',route);p.goto(BASE,wait_until='domcontentloaded')
  if helmet:p.locator('#vcam').tap()
  p.wait_for_function("document.querySelector('#pg5').dataset.phase==='pre'")
  a=p.evaluate("statusTest(null)");rows=[]
  for label,detail,tone in items:
   r=p.evaluate('x=>statusTest(...x)',[label,detail,tone]);assert r['visible'] and r['label']==label and r['detail']==detail and r['headlineFits'] and r['occlusion']==0 and r['layout']==a['layout'] and r['aria']=='polite' and r['pointer']=='none' and r['pressure']=='hidden',r
   rows.append([label,r['detailFits']])
  end=p.evaluate("statusTest(null)");assert not end['visible'] and end['eventFlag'] is None and end['layout']==a['layout'] and end['pressure']==a['pressure'] and not errs,(a,end,errs)
  print(json.dumps({'width':w,'height':h,'helmet':helmet,'feedback':rows,'layout':end['layout'],'errors':errs}),flush=True);c.close()
 b.close()
