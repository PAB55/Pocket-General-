"""Actual touch field goals and punts, committed game log and read-only Franchise stats."""
import json,mimetypes,os
from pathlib import Path
from datetime import datetime,timezone
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1];base='https://pab55.github.io/Pocket-General-/'
raw=(root/'index.html').read_text();i=raw.rindex('})();')
html=raw[:i]+"""
window.specialTeamsSetup=async mode=>{
 await loadCalibration();await requestRosters();persist('pg-physics-opponent-v1',{enabled:false});
 const club=ensureRoster(makeCamp(mode,1,[],'BUF'));campaigns[mode]=club;beginCampaign(mode);club.coachRole='both';
};
window.specialTeamsFixture=(spot,idx,final)=>{
 camp.quarter=final?4:1;camp.seconds=final?1:240;camp.points=35;camp.defPoints=0;camp.next={spot,down:4,need:Math.min(8,100-spot),n:idx};camp.pending=false;camp.regulation=true;
 restoreCampaign();settlePreShift();preShift=null;saveCamp();
};
window.specialTeamsState=()=>camp?({phase,stats:structuredClone(camp.gameStats),season:structuredClone(camp.stats),results:structuredClone(camp.results),pending:camp.pending,next:camp.next,record:record&&{result:record.result,punt:record.punt??null,good:record.good??null,epa:record.epa?.value??null},saved:localStorage.getItem('pg-campaign-v1')}):null;
"""+raw[i:]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--disable-gpu','--no-sandbox'])
 for w,mode in [(320,'dynasty'),(390,'dynasty'),(390,'season')]:
  c=b.new_context(viewport={'width':w,'height':844 if w==390 else 658},is_mobile=True,has_touch=True,service_workers='block',device_scale_factor=2)
  def route(q):
   if not q.request.url.startswith(base):return q.abort()
   f=urlsplit(q.request.url[len(base):]).path or 'index.html'
   try:q.fulfill(status=200,body=html if f=='index.html' else (root/f).read_bytes(),content_type=mimetypes.guess_type(f)[0] or 'application/octet-stream')
   except OSError:q.abort()
  c.route('**/*',route);p=c.new_page();err=[];p.on('pageerror',lambda e:err.append(str(e)));p.clock.set_fixed_time(datetime(2026,12,25,18,tzinfo=timezone.utc))
  p.goto(base,wait_until='domcontentloaded');p.evaluate('specialTeamsSetup',mode)
  recorded=[]
  for idx,(spot,name,final) in enumerate([(35,'PUNT',False),(65,'PUNT',False),(70,'FIELD GOAL',True)]):
   p.evaluate('([spot,idx,final])=>specialTeamsFixture(spot,idx,final)',[spot,idx,final])
   p.get_by_role('button',name=name,exact=True).tap()
   p.wait_for_function("specialTeamsState().phase==='post'&&!!specialTeamsState().stats.specialTeams",timeout=30000)
   x=p.evaluate('specialTeamsState()');assert x['record']['result']==name and x['record']['epa'] is not None
   recorded.append(x['record'])
   assert x['stats']['kicks']==idx+1 and x['stats']['attempts']==0
  assert x['pending'] and len(x['results'])==1
  first,second,fg=recorded;assert first['punt'] and not second['punt'] and isinstance(fg['good'],bool)
  expected={'schema':1,'fieldGoalAttempts':1,'fieldGoalsMade':int(fg['good']),'punts':2,'placementSamples':1,'netYards':first['punt']['net'],'touchbacks':int(first['punt']['touchback']),'inside20':int(first['punt']['receivingSpot']<20)}
  assert x['stats']['specialTeams']==expected and x['results'][0]['stats']['specialTeams']==expected and x['season']['specialTeams']==expected
  p.locator('#navseason').tap();dlg=p.get_by_role('dialog')
  if mode=='dynasty':dlg.get_by_role('button',name='OPEN DYNASTY HUB').tap()
  dlg.get_by_role('tab',name='Team stats').tap()
  book=dlg.get_by_role('region',name='Recorded special teams')
  assert book.is_visible() and 'Regular season · 3 recorded kick results' in book.inner_text()
  assert '3 kick results recorded; 3 total classified kicks' in book.inner_text()
  log=book.get_by_role('region',name='Regular season special teams game log')
  cells=log.locator('tbody tr td').all_inner_texts();assert cells==['3 / 3',f"{int(fg['good'])}/1",'100.0%' if fg['good'] else '0.0%','2','1',str(first['punt']['net']),f"{first['punt']['net']:.1f}",str(int(first['punt']['touchback'])),str(int(first['punt']['receivingSpot']<20))],cells
  assert log.evaluate('(el)=>el.clientWidth<=el.parentElement.clientWidth+1'),log.evaluate('(el)=>[el.clientWidth,el.parentElement.clientWidth]')
  book.get_by_text('Playoffs',exact=True).tap();book.get_by_text('No recorded valid games in this split.',exact=True).last.wait_for(state='visible',timeout=5000)
  assert p.evaluate('specialTeamsState().saved')==x['saved'] and not err,err
  p.reload(wait_until='domcontentloaded');p.locator('#navseason').tap();dlg=p.get_by_role('dialog')
  if mode=='dynasty':dlg.get_by_role('button',name='OPEN DYNASTY HUB').tap()
  dlg.get_by_role('button',name='RESUME '+mode.upper(),exact=True).tap();p.wait_for_function("specialTeamsState()?.pending===true",timeout=30000)
  reload=p.evaluate('specialTeamsState()');assert reload['results'][0]['stats']['specialTeams']==expected and reload['stats']['specialTeams']==expected and not err
  print(json.dumps({'width':w,'mode':mode,'gameFinal':True,'ledger':expected,'actualTouches':3,'cells':cells,'saveReadOnly':True,'reload':True,'errors':err}),flush=True)
  c.close()
 b.close()
