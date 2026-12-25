"""Actual touch opponent-game defensive log, with deliberately stalled statistical fallback."""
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
 beginCampaign('dynasty');club.coachRole='both';club.quarter=4;club.seconds=45;
 club.points=14;club.defPoints=17;club.next={spot:35,down:4,need:40,n:0,seconds:45};club.pending=false;
 restoreCampaign();settlePreShift();preShift=null;
 return {mode,team:club.team,quarter:club.quarter,seconds:club.seconds,down:driveDown,need:driveNeed};
};
window.finishDefenseAudit=()=>{camp.quarter=4;camp.seconds=1;camp.defPoints=camp.points+3;camp.next.seconds=1;restoreCampaign();settlePreShift();preShift=null;};
window.currentConceptAudit=()=>({phase,mode,record:record&&{result:record.result,gain:record.gain,epa:record.epa?.value,clock:record.clockDetail,fallback:record.opponentPhysicsFallbackReason??null},stats:sessionStats,club:camp&&{kind:camp.kind,quarter:camp.quarter,seconds:camp.seconds,points:camp.points,defPoints:camp.defPoints,next:camp.next,pending:camp.pending,opponentSnaps:camp.opponentSnaps,defenseBox:camp.opponentDefenseBox,game:camp.results.at(-1)},career:structuredClone(campaigns.career),version:SIMULATION_WORKER_VERSION});
"""+source[pos:]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'),args=['--disable-gpu','--no-sandbox'])
 for w,h,stall in [(320,658,False),(390,844,False),(390,844,True)]:
  c=b.new_context(viewport={'width':w,'height':h},is_mobile=True,has_touch=True,service_workers='block')
  if stall:c.add_init_script("""const p=Worker.prototype.postMessage;Worker.prototype.postMessage=function(m,...a){if(m?.job?.kind==='opponent-drive')return;return p.call(this,m,...a)};""")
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
  clock=post['record']['clock']
  if stall:
   assert clock['opponentSource']=='statistical' and post['record']['fallback']=='timeout',post['record']
   assert p.get_by_text('Opponent physics unavailable (worker exceeded 4.5s) · statistical fallback used.',exact=True).is_visible()
  else:
   assert clock['opponentSource']=='physics',clock
   plays=clock['opponentPlayLog'];names=[x['concept'] for x in plays if x.get('concept')]
   assert names and all(x.get('concept') for x in plays if x['call'] in ['quick','balanced','vertical'])
  receipt=post['club']['defenseBox'];assert receipt and not receipt['invalid'],post
  expected=0 if stall else clock['opponentSnaps']
  assert receipt['box']['snaps']==expected and receipt['through']==post['club']['opponentSnaps'],receipt
  if not stall:
   assert receipt['box']['passYards']==sum(x['gain'] for x in plays if x['result']=='COMPLETE')
   assert receipt['box']['rushYards']==sum(x['gain'] for x in plays if x['result'] in ['HANDOFF','SCRAMBLE','QB RUN'])
  if not post['club']['pending']:
   p.evaluate('finishDefenseAudit()')
   for name in ['RUN BALL','ZONE','INSIDE ZONE','RIGHT']:button(name).tap(timeout=15000)
   button('SNAP BALL').tap()
   p.wait_for_function("currentConceptAudit().phase==='post'&&currentConceptAudit().club.pending",timeout=30000)
  final=p.evaluate('currentConceptAudit()');game=final['club']['game']
  assert final['club']['pending'] and game and game['opponentDefense']['box']['snaps']==expected,final
  assert game['opponentDefense']['opponentSnaps']==game['opponentSnaps']
  assert game['opponentDefense']['box']==receipt['box']
  save=p.evaluate("localStorage.getItem('pg-campaign-v1')");assert save
  p.reload(wait_until='domcontentloaded');assert p.evaluate("localStorage.getItem('pg-campaign-v1')")==save
  p.locator('#navseason').tap();d=p.get_by_role('dialog');d.get_by_role('button',name='OPEN DYNASTY HUB').tap()
  d.get_by_role('tab',name='Team stats').tap()
  box=d.get_by_role('region',name='Recorded opponent-drive defense');assert box.is_visible()
  assert box.get_by_text(f'{expected} recorded physical snaps / {game["opponentSnaps"]} total opponent snaps',exact=False).is_visible()
  table=box.get_by_role('region',name='Regular season defense game log');assert table.is_visible()
  assert table.get_by_role('cell',name=f'{expected} / {game["opponentSnaps"]}',exact=True).is_visible()
  if stall:assert box.get_by_text('No physical opponent snaps recorded for these finals.',exact=True).is_visible()
  else:
   assert table.get_by_role('cell',name=str(receipt['box']['passYards']),exact=True).count()>0
  assert p.evaluate("localStorage.getItem('pg-campaign-v1')")==save
  assert final['career']==pre['career'] and not errors and all(x.endswith('?v='+str(final['version'])) for x in requests),(errors,requests)
  print(json.dumps(dict(width=w,forcedTimeout=stall,source=clock['opponentSource'],final=game['opponentDefense'],total=game['opponentSnaps'],saveReload=True,careerUnchanged=True,noPageErrors=True)),flush=True)
  c.close()
 b.close()
