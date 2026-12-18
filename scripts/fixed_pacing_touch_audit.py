"""Run the real matched replay four times without changing the recorded play or save."""
import mimetypes,os,sys
from datetime import datetime,timezone
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[1];base='https://pab55.github.io/Pocket-General-/'
source=(root/'index.html').read_text();i=source.rindex('})();')
source=source[:i]+"""
let sent=false;const originalDraw=draw;
draw=function(){
 const ret=originalDraw();
 if(phase==='live'&&!sent&&t>=.9){
  sent=true;queueMicrotask(()=>{if(phase!=='live')return;t=.9;playbackStamp=performance.now()+1000;
  choose(1);document.querySelector('#vactions [data-pass-style=touch]')?.click();});
 }
 return ret;
};
window.fixedAudit=()=>({phase,t,settled:!preShift,density:[cv.width,cv.height],
 release:record?.release,outcome:record?.result,epa:record?.epa?.value,score:record?.score,
 snaps:sessionStats.snaps,cap:mobileDensityCap,rating:document.querySelector('#vpassrating').textContent,
 saves:Object.fromEntries(Object.keys(localStorage).sort().map(k=>[k,localStorage.getItem(k)]))});
"""+source[i:]
with sync_playwright() as pw:
 engine=sys.argv[1]
 b=pw.webkit.launch() if engine=='webkit' else pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 width=320 if engine=='webkit' else 390
 c=b.new_context(viewport={'width':width,'height':700},device_scale_factor=3,has_touch=True,is_mobile=True,service_workers='block')
 requests=[]
 def route(r):
  u=r.request.url
  if not u.startswith(base):return r.abort()
  f=urlsplit(u[len(base):]).path or 'index.html';requests.append(f)
  if f.endswith(('.json','.csv','.gz')):return r.abort()
  try:r.fulfill(status=200,body=source if f=='index.html' else (root/f).read_bytes(),content_type=mimetypes.guess_type(f)[0] or 'application/octet-stream')
  except OSError:r.abort()
 c.route('**/*',route);p=c.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
 p.clock.set_fixed_time(datetime(2026,12,17,23,0,tzinfo=timezone.utc))
 p.goto(base,wait_until='domcontentloaded')
 assert 'engine/fixed-pacing.js' not in requests
 assert not p.get_by_role('region',name='Matched replay pacing test').count()
 p.goto(base+'?pacingab=1&livepacing=0',wait_until='domcontentloaded')
 p.locator('#navdaily').tap()
 p.wait_for_function("fixedAudit().phase==='pre'&&fixedAudit().settled")
 p.get_by_role('button',name='SNAP BALL',exact=True).tap()
 p.get_by_role('button',name='NEXT SNAP',exact=True).wait_for(timeout=25000)
 before=p.evaluate('fixedAudit()');assert before['epa'] is not None
 panel=p.get_by_role('region',name='Matched replay pacing test')
 go=panel.get_by_role('button',name='RUN MATCHED REPLAYS')
 go.tap();panel.get_by_role('button',name='CANCEL COMPARISON').tap()
 p.wait_for_function("fixedAudit().phase==='post'")
 assert p.evaluate('fixedAudit()')==before
 go.tap()
 p.wait_for_function("document.querySelector('[aria-label=\"Matched replay pacing test\"] pre').textContent.includes('FIXED-SIZE MATCHED REPLAY')",timeout=35000)
 report=panel.locator('pre').text_content()
 assert '2.00× · '+str(width*2)+'×' in report and '1.75× · '+str(int(width*1.75+.5))+'×' in report,report
 for field in ('dropback:','flight:','transition:','Idle callback reference:','first rendered frame'):
  assert field in report,report
 assert report.count('first rendered frame')==4
 assert panel.get_by_role('button',name='COPY REPORT').is_visible()
 assert p.evaluate('fixedAudit()')==before,(before,p.evaluate('fixedAudit()'))
 p.get_by_role('button',name='NEXT SNAP',exact=True).tap()
 p.wait_for_function("fixedAudit().phase==='pre'")
 assert not errors,errors
 print(engine,'four matched replays, two buffers, original EPA/rating/save restored, next snap works')
 print(report)
 b.close()
