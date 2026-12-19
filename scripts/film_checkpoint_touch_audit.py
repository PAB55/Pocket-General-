"""Touch-test advanced Film Room contact/end/decision jumps without changing the recorded snap."""
from datetime import datetime, timezone
import json, mimetypes, os
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
BASE = 'https://pab55.github.io/Pocket-General-/'
raw = (ROOT / 'index.html').read_text()
last = raw.rindex('})();')
script = """
let auditSent=false;
const auditDraw=draw;
draw=function(){
 const out=auditDraw();
 if(phase==='live'&&!auditSent&&t>=.95){
  auditSent=true;queueMicrotask(()=>{if(phase!=='live')return;t=.95;choose(1);
   document.querySelector('#vactions [data-pass-style=touch]')?.click();});
 }
 return out;
};
window.armFilmCheckpoint=()=>{auditSent=false;};
window.filmCheckpointAudit=()=>({phase,settled:!preShift,t,replay,alternate:!!filmAlt,
 event:record&&{result:record.result,release:record.release,end:record.end,score:record.score,
                 epa:record.epa?.value,rating:$('vpassrating').textContent,contact:filmContactCheckpoint(record)},
 save:JSON.stringify(localStorage)});
"""
html = raw[:last] + script + raw[last:]
with sync_playwright() as pw:
 browser = pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],
   args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
 for width,height in ((390,844),(320,658)):
  ctx=browser.new_context(viewport={'width':width,'height':height},is_mobile=True,has_touch=True,
   device_scale_factor=3,service_workers='block')
  def route(req):
   if not req.request.url.startswith(BASE):return req.abort()
   f=urlsplit(req.request.url[len(BASE):]).path or 'index.html'
   if f.endswith(('.json','.csv','.gz')):return req.abort()
   try:req.fulfill(status=200,body=html if f=='index.html' else (ROOT/f).read_bytes(),
     content_type=mimetypes.guess_type(f)[0] or 'application/octet-stream')
   except OSError:req.abort()
  ctx.route('**/*',route)
  p=ctx.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
  p.clock.set_fixed_time(datetime(2026,12,17,23,0,tzinfo=timezone.utc))
  p.goto(BASE,wait_until='domcontentloaded');p.locator('#navdaily').tap()
  checks=0
  for n in range(5):
   p.wait_for_function("filmCheckpointAudit().phase==='pre'&&filmCheckpointAudit().settled")
   p.evaluate('armFilmCheckpoint()')
   p.get_by_role('button',name='SNAP BALL',exact=True).tap()
   compare=p.get_by_role('button',name='Compare every throw',exact=True)
   compare.wait_for(timeout=25000);before=p.evaluate('filmCheckpointAudit()')
   compare.tap()
   assert p.locator('#vactions').evaluate('(e)=>e.scrollWidth<=e.clientWidth+2')
   event=before['event']
   p.locator('#vfilmnotes button[data-pass-type]').first.tap()
   if event['contact']:
    p.get_by_role('button',name=event['contact']['label'].upper(),exact=True).tap()
    current=p.evaluate('filmCheckpointAudit()')
    assert current['t']==event['contact']['at'] and not current['alternate'] and not current['replay'],current
    checks+=1
   p.get_by_role('button',name='RELEASE FRAME',exact=True).tap()
   assert p.evaluate('filmCheckpointAudit().t')==event['release']
   if not event['contact'] or abs(event['contact']['at']-event['end'])>.015:
    p.get_by_role('button',name='END OF PLAY',exact=True).tap()
    assert p.evaluate('filmCheckpointAudit().t')==event['end']
   p.get_by_role('button',name='BACK TO GRADE',exact=True).tap()
   after=p.evaluate('filmCheckpointAudit()')
   assert after['event']==before['event'] and after['save']==before['save'],(before,after)
   p.get_by_role('button',name='RESULTS' if n==4 else 'NEXT SNAP',exact=True).tap()
  assert not errors and checks>0,errors
  print(json.dumps({'size':[width,height],'snaps':5,'recorded_contact_jumps':checks,'stats_and_save_unchanged':True}),flush=True)
  ctx.close()
 browser.close()
