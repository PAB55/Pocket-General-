"""Capture naturally settled actual standard Daily and franchise pre-snap physics inputs."""
import json,mimetypes,os
from pathlib import Path
from datetime import datetime,timezone
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1];base='https://pab55.github.io/Pocket-General-/'
raw=(root/'index.html').read_text();i=raw.rindex('})();');html=raw[:i]+"""
window.outletCapture=()=>({phase,mode,passStyle,settled:!preShift,input:structuredClone(simulationInput())});
window.setupOutletFranchise=async(team)=>{await loadCalibration();await requestRosters();const club=ensureRoster(makeCamp('dynasty',1,[],team));campaigns.dynasty=club;beginCampaign('dynasty');club.coachRole='both';restoreCampaign();return {team:club.team,mode};};
"""+raw[i:]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--disable-gpu','--no-sandbox'])
 rows=[]
 teams=['BUF','BAL','KC','MIA','PHI','SF','DET','HOU'];more=os.getenv('OUTLET_COACH_CALLS')=='1';cases=[('dynasty',24,t) for t in teams] if more else [('daily',d,None) for d in range(1,25)]+[('dynasty',24,t) for t in teams]
 for mode,day,team in cases:
  c=b.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,service_workers='block')
  def route(q):
   if not q.request.url.startswith(base):return q.abort()
   f=urlsplit(q.request.url[len(base):]).path or 'index.html'
   try:q.fulfill(body=html if f=='index.html' else (root/f).read_bytes(),content_type=mimetypes.guess_type(f)[0] or 'application/octet-stream')
   except OSError:q.abort()
  c.route('**/*',route);p=c.new_page();err=[];p.on('pageerror',lambda e:err.append(str(e)));p.clock.set_fixed_time(datetime(2026,12,day,20,tzinfo=timezone.utc))
  p.goto(base,wait_until='domcontentloaded')
  if mode=='daily':p.locator('#navdaily').tap()
  else:
   assert p.evaluate('setupOutletFranchise',team)=={'team':team,'mode':'dynasty'}
   # Real coach mode pass call, selected from regular menu.
   button=lambda n:p.get_by_role('button',name=n,exact=True)
   if button('CALL PASS').is_visible():
    button('CALL PASS').tap()
    if more:button('QUICK CONCEPTS · 12').tap();button('QUICK GAME').tap()
    else:button('STICK').tap()
  p.wait_for_function(f"outletCapture().phase==='pre'&&outletCapture().mode==='{mode}'&&outletCapture().settled",timeout=30000)
  r=p.evaluate('outletCapture()');assert r['phase']=='pre' and r['passStyle']=='standard' and not err,(mode,day,team,r,err)
  rows.append({'mode':mode,'day':day,'team':team,'input':r['input']})
  print(mode,day,team,r['input']['s'][:6],r['input']['selectedQB'],flush=True)
  Path(os.environ['AUDIT_OUTPUT']).write_text(json.dumps(rows))
  if more:
   button('CALL PASS').tap();button('QUICK CONCEPTS · 12').tap();button('ANGLE').tap();p.wait_for_function("outletCapture().phase==='pre'&&outletCapture().settled",timeout=30000)
   second=p.evaluate('outletCapture()');assert second['passStyle']=='standard' and second['input']['s'][0]=='ANGLE' and not err
   rows.append({'mode':mode,'day':day,'team':team,'input':second['input']});print(mode,day,team,second['input']['s'][:6],flush=True)
   Path(os.environ['AUDIT_OUTPUT']).write_text(json.dumps(rows))
  c.close()
 b.close()
