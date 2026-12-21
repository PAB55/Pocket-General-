"""Reproduce same-day Daily Five setup drift without changing gameplay."""
import json,mimetypes,os
from pathlib import Path
from datetime import datetime, timezone
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
repo=Path(__file__).resolve().parents[1]
base='https://pab55.github.io/Pocket-General-/'
raw=(repo/'index.html').read_text()
i=raw.rindex('})();')
html=raw[:i]+"""
window.qaSnapshot=()=>({key:scenarioKey(),n,seed:seedPlay,play:s[0],coverage:s[5],id:scenarioInfo?.id,pool:activeScripts().length,year:$('vseason').value});
window.qaWarm=async()=>{await loadHostedSeason(false);await loadCalibration();return activeScripts().length;};
"""+raw[i:]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),args=['--disable-gpu'])
 results=[]
 for choose in ('cold','warm','cold','warm'):
  c=b.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,device_scale_factor=2,service_workers='block')
  def route(q):
   if not q.request.url.startswith(base): return q.abort()
   f=urlsplit(q.request.url[len(base):]).path or 'index.html'
   if choose=='cold' and f.startswith('data/scenarios/'):return q.abort()
   try:q.fulfill(body=html if f=='index.html' else (repo/f).read_bytes(),content_type=mimetypes.guess_type(f)[0] or 'application/octet-stream')
   except OSError:q.abort()
  c.route('**/*',route)
  p=c.new_page()
  p.clock.set_fixed_time(datetime(2026,12,19,19,tzinfo=timezone.utc))
  p.goto(base,wait_until='domcontentloaded')
  if choose=='warm':p.evaluate('qaWarm()')
  p.locator('#navdaily').tap()
  row=p.evaluate('qaSnapshot()');results.append(row);print(choose,row,flush=True)
  c.close()
 assert results[0]==results[2] and results[1]==results[3],results
 assert results[0]['key']==results[1]['key'] and results[0]['seed']!=results[1]['seed'] and results[0]['id']!=results[1]['id'],results
 if output := os.environ.get('DAILY_SOURCE_REPORT'):
  Path(output).write_text(json.dumps(results,indent=2))
