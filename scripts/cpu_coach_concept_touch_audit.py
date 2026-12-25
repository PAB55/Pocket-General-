"""Mobile touch possession boundary with genuine opponent worker, named concept log, save/reload."""
import json,mimetypes,os
from datetime import datetime,timezone
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
base='https://pab55.github.io/Pocket-General-/'
source=(root/'index.html').read_text();pos=source.rindex('})();')
source=source[:pos]+"""
window.prepareConceptAudit=async()=>{
 await loadCalibration();await requestRosters();persist('pg-physics-opponent-v1',{enabled:true});
 const club=ensureRoster(makeCamp('dynasty',1,[],'BUF'));
 campaigns.dynasty=club;campaigns.career=ensureRoster(makeCamp('career',1,[],'CHI'));
 beginCampaign('dynasty');club.coachRole='both';club.quarter=4;club.seconds=125;
 club.points=14;club.defPoints=17;club.next={spot:35,down:4,need:40,n:0,seconds:125};club.pending=false;
 restoreCampaign();settlePreShift();preShift=null;
 return {mode,team:club.team,quarter:club.quarter,seconds:club.seconds,down:driveDown,need:driveNeed};
};
window.currentConceptAudit=()=>({phase,mode,record:record&&{result:record.result,gain:record.gain,epa:record.epa?.value,clock:record.clockDetail},stats:sessionStats,club:camp&&{kind:camp.kind,quarter:camp.quarter,seconds:camp.seconds,points:camp.points,defPoints:camp.defPoints,next:camp.next},career:structuredClone(campaigns.career),version:SIMULATION_WORKER_VERSION});
"""+source[pos:]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'),args=['--disable-gpu','--no-sandbox'])
 for w,h in [(320,658),(390,844)]:
  c=b.new_context(viewport={'width':w,'height':h},is_mobile=True,has_touch=True,service_workers='block')
  requests=[]
  def route(r):
   if not r.request.url.startswith(base):return r.abort()
   path=urlsplit(r.request.url[len(base):]).path or 'index.html'
   if path.startswith('data/scenarios/'):return r.abort()
   if path=='engine/simulation-worker.js':requests.append(r.request.url)
   try:r.fulfill(status=200,body=source if path=='index.html' else (root/path).read_bytes(),content_type=mimetypes.guess_type(path)[0] or 'application/octet-stream')
   except OSError:r.abort()
  c.route('**/*',route);p=c.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
  p.clock.set_fixed_time(datetime(2026,12,23,20,tzinfo=timezone.utc))
  p.goto(base,wait_until='domcontentloaded')
  p.wait_for_timeout(1000)
  print('PRE',w,p.evaluate('prepareConceptAudit()'),flush=True)
  pre=p.evaluate('currentConceptAudit()')
  menu=p.locator('#vplaymenu'); menu.tap();assert menu.get_attribute('aria-expanded')=='true';menu.tap();assert menu.get_attribute('aria-expanded')=='false';menu.press('Enter');assert menu.get_attribute('aria-expanded')=='true';menu.press('Enter');assert menu.get_attribute('aria-expanded')=='false'
  button=lambda name:p.get_by_role('button',name=name,exact=True)
  for name in ['RUN BALL','ZONE','INSIDE ZONE','RIGHT']:
   button(name).tap(timeout=15000)
   if name!='RIGHT':assert menu.get_attribute('aria-expanded')=='true',name
  button('SNAP BALL').tap()
  p.wait_for_function("currentConceptAudit().phase==='post'&&!!currentConceptAudit().record?.clock",timeout=30000)
  button('TEACH TAPE').wait_for(timeout=30000)
  post=p.evaluate('currentConceptAudit()')
  print('POST',w,json.dumps(post['record']),flush=True)
  assert post['record']['result']=='HANDOFF',post['record']
  assert isinstance(post['record']['epa'],(int,float)),post['record']
  clock=post['record']['clock'];assert clock['opponentSource']=='physics',clock
  plays=clock['opponentPlayLog'];assert plays and all(x.get('concept') for x in plays if x['call'] in ['quick','balanced','vertical'])
  names=[x['concept'] for x in plays if x.get('concept')];assert names,names
  element=p.get_by_text('Opponent drive · '+str(len(plays))+' physical snaps',exact=True)
  element.tap(); row=element.locator('..').locator('li').filter(has_text=names[0]); assert row.count()>=1; assert row.first.is_visible()
  assert post['career']==pre['career'] and not errors and all(x.endswith('?v='+str(post['version'])) for x in requests),(errors,requests)
  save=p.evaluate("localStorage.getItem('pg-campaign-v1')");assert save
  p.reload(wait_until='domcontentloaded');assert p.evaluate("localStorage.getItem('pg-campaign-v1')")==save
  print(json.dumps(dict(width=w,concepts=names,physicalSnaps=len(plays),epa=post['record']['epa'],saveReload=True,careerUnchanged=True,noPageErrors=True)),flush=True)
  c.close()
 b.close()
