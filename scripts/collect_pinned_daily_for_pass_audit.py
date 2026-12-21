"""Capture the shipped Daily Five worker inputs in isolated Chromium; no game code edited."""
import json,mimetypes,os,sys
from pathlib import Path
from datetime import datetime, timezone
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
repo=Path(__file__).resolve().parents[1]
base='https://pab55.github.io/Pocket-General-/'
raw=(repo/'index.html').read_text()
i=raw.rindex('})();')
html=raw[:i]+"""
window.qaReady=async()=>{await loadCalibration();await requestRosters();};
window.qaCapture=(i,elite)=>{
 if(i===0){$('vmode').value='daily';$('velite').value=elite?'elite':'standard';reset();}
 else{n=i;prep();}
 return structuredClone({key:scenarioKey(),id:scenarioInfo.id,input:simulationInput(preShift?preShiftFrame(preShift.base,preShift.target,1):preState)});
};
"""+raw[i:]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),args=['--disable-gpu'])
 c=b.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,service_workers='block')
 def route(q):
  if not q.request.url.startswith(base):return q.abort()
  f=urlsplit(q.request.url[len(base):]).path or 'index.html'
  if f.startswith('data/scenarios/'):return q.abort()
  try:q.fulfill(body=html if f=='index.html' else (repo/f).read_bytes(),content_type=mimetypes.guess_type(f)[0] or 'application/octet-stream')
  except OSError:q.abort()
 c.route('**/*',route);page=c.new_page();errors=[];page.on('pageerror',lambda error:errors.append(str(error)))
 page.clock.set_fixed_time(datetime(2026,12,4,19,tzinfo=timezone.utc))
 page.goto(base,wait_until='domcontentloaded');page.evaluate('qaReady()')
 rows=[]
 days=tuple(map(int,os.environ.get('PG_DAILY_DATES','4,6,8,10,12,14,16,23').split(',')))
 for day in days:
  page.clock.set_fixed_time(datetime(2026,12,day,19,tzinfo=timezone.utc))
  for elite in (False,True):
   for i in range(5):
    a=page.evaluate('([i,e])=>qaCapture(i,e)',[i,elite]);assert a['input']['selectedQB'] in a['input']['PROFILES']
    rows.append(a|{'elite':elite,'day':day,'rep':i+1})
 assert len(set(x['key'] for x in rows))==len(rows) and not errors,errors
 Path(sys.argv[1]).write_text(json.dumps(rows))
 print(len(rows),'bundle-sourced Daily inputs')
 c.unroute_all(behavior='wait');c.close();b.close()
