"""Actual touch kicks in two test seasons, using the game's actual archive serializer.
Season rollover fixture shortens games; no simulated stat injection or user data mutation."""
import json,mimetypes,os
from pathlib import Path
from datetime import datetime,timezone
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1];base='https://pab55.github.io/Pocket-General-/'
raw=(root/'index.html').read_text();i=raw.rindex('})();')
html=raw[:i]+"""
window.kickCareerSetup=async()=>{
 await loadCalibration();await requestRosters();persist('pg-physics-opponent-v1',{enabled:false});
 const club=ensureRoster(makeCamp('dynasty',1,[],'BUF'));campaigns.dynasty=club;beginCampaign('dynasty');club.coachRole='both';
};
window.kickCareerFixture=(spot,idx,final)=>{
 camp.quarter=final?4:1;camp.seconds=final?1:240;camp.points=35;camp.defPoints=0;camp.next={spot,down:4,need:Math.min(8,100-spot),n:idx};camp.pending=false;camp.regulation=true;
 restoreCampaign();settlePreShift();preShift=null;saveCamp();
};
window.kickCareerArchive=()=>{const old=camp,archive=archiveFranchiseYear(old);
 const club=ensureRoster(makeCamp('dynasty',2,[archive],old.team));campaigns.dynasty=club;beginCampaign('dynasty');club.coachRole='both';saveCamp();return archive;};
window.kickCareerState=()=>camp?({phase,year:camp.year,pending:camp.pending,results:camp.results,prior:camp.prior,regular:franchiseSpecialTeamsCareerModel(camp).regular,record:record&&{result:record.result,punt:record.punt??null,good:record.good??null},saved:localStorage.getItem('pg-campaign-v1')}):null;
"""+raw[i:]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--disable-gpu','--no-sandbox'])
 for w in [320,390]:
  c=b.new_context(viewport={'width':w,'height':844 if w==390 else 658},is_mobile=True,has_touch=True,service_workers='block',device_scale_factor=2)
  def route(q):
   if not q.request.url.startswith(base):return q.abort()
   f=urlsplit(q.request.url[len(base):]).path or 'index.html'
   try:q.fulfill(status=200,body=html if f=='index.html' else (root/f).read_bytes(),content_type=mimetypes.guess_type(f)[0] or 'application/octet-stream')
   except OSError:q.abort()
  c.route('**/*',route);p=c.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.clock.set_fixed_time(datetime(2026,12,25,18,tzinfo=timezone.utc))
  p.goto(base,wait_until='domcontentloaded');p.evaluate('kickCareerSetup()')
  for idx,(spot,name,final) in enumerate([(35,'PUNT',False),(70,'FIELD GOAL',True)]):
   p.evaluate('([spot,idx,final])=>kickCareerFixture(spot,idx,final)',[spot,idx,final])
   p.get_by_role('button',name=name,exact=True).tap();p.wait_for_function("kickCareerState()?.phase==='post'",timeout=30000)
  before=p.evaluate('kickCareerState()');assert before['pending'] and len(before['results'])==1
  r1=before['results'][0]['stats']['specialTeams'];assert r1['punts']==1 and r1['placementSamples']==1 and r1['fieldGoalAttempts']==1
  archive=p.evaluate('kickCareerArchive()');assert archive['results'][0]['stats']['specialTeams']==r1
  assert archive['team']=='BUF' and archive['pending'] is True and archive['week']==archive['results'][0]['week'] and len(archive['schedule'])==18
  assert any(archive['team'] in f and archive['results'][0]['opponent'] in f for f in archive['schedule'][archive['week']-1])
  p.evaluate('kickCareerFixture(35,0,true)');p.get_by_role('button',name='PUNT',exact=True).tap()
  p.wait_for_function("kickCareerState()?.phase==='post'&&kickCareerState()?.pending",timeout=30000)
  x=p.evaluate('kickCareerState()');r2=x['results'][0]['stats']['specialTeams'];assert x['year']==2 and r2['punts']==1 and r2['placementSamples']==1 and x['prior'][0]['results'][0]['stats']['specialTeams']==r1
  m=x['regular'];assert m['known']==3 and m['games']==2 and m['sum']['punts']==2 and m['sum']['placementSamples']==2 and m['sum']['netYards']==r1['netYards']+r2['netYards']
  def inspect():
   p.locator('#navseason').tap();dlg=p.get_by_role('dialog');dlg.get_by_role('button',name='OPEN DYNASTY HUB').tap();dlg.get_by_role('tab',name='History').tap()
   book=dlg.get_by_role('region',name='Recorded special teams career');book.get_by_text('Regular season · 3 recorded kick results',exact=True).tap()
   log=book.get_by_role('region',name='Regular season career special teams seasons');log.wait_for(state='visible')
   rows=log.locator('tbody tr');assert rows.count()==2 and rows.nth(0).get_by_role('rowheader').inner_text()=='Year 2 · Current' and rows.nth(1).get_by_role('rowheader').inner_text()=='Year 1 · Archived'
   assert rows.nth(0).locator('td').all_inner_texts()==['1 / 1','1 / 1','0/0','—','1','1',str(r2['netYards']),f"{r2['netYards']:.1f}",str(r2['touchbacks']),str(r2['inside20'])]
   assert rows.nth(1).locator('td').all_inner_texts()==['1 / 1','2 / 2',f"{r1['fieldGoalsMade']}/1",'100.0%' if r1['fieldGoalsMade'] else '0.0%','1','1',str(r1['netYards']),f"{r1['netYards']:.1f}",str(r1['touchbacks']),str(r1['inside20'])]
   assert f"{(r1['netYards']+r2['netYards'])/2:.1f}" in book.inner_text() and log.evaluate('(el)=>el.clientWidth<=el.parentElement.clientWidth+1')
   assert 'Playoffs · 0 recorded kick results' in book.inner_text()
  inspect();assert p.evaluate('kickCareerState().saved')==x['saved'] and not errors,errors
  p.reload(wait_until='domcontentloaded');inspect();assert p.evaluate("localStorage.getItem('pg-campaign-v1')")==x['saved'] and not errors,errors
  print(json.dumps({'width':w,'actualKicks':3,'actualArchiveSerializer':True,'seasonBoundaryFixture':True,'archived':r1,'current':r2,'pooled':m['sum'],'readOnly':True,'reload':True,'errors':errors}),flush=True)
  c.close()
 b.close()
