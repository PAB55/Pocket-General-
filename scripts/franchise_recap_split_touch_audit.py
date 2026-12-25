"""Actual responsive Franchise tabs with isolated malformed saved-game slots.
No production saves or simulation mutation, actual current/archived coaching, player and recap UI."""
import json,mimetypes,os
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1];base='https://pab55.github.io/Pocket-General-/'
raw=(root/'index.html').read_text();i=raw.rindex('})();')
html=raw[:i]+"""
window.seedRecapSplitAudit=async kind=>{
 await loadHostedSeason(false);await loadCalibration();await requestRosters();
 const c=ensureRoster(makeCamp(kind,2,[],'BUF'));ensureFranchiseEconomy(c);ensureCPUFranchises(c);
 const qb=c.roster.find(p=>p.pos==='QB'&&c.depth.includes(p.id)),wr=c.roster.find(p=>p.pos==='WR'),rb=c.roster.find(p=>p.pos==='RB');
 const make=(week,opponent,name,points=24,schema='v4',epa=.4,yards=12)=>{
  const stats={...blankStats(),snaps:3,advancedSnaps:3,classifiedSnaps:3,scrimmageSnaps:3,attempts:2,completions:1,readCount:2,releaseSum:2.4,depthSum:16,tight:1,passYds:yards,rushAtt:1,rushYds:4,handoffAtt:1,handoffYds:4,epaSchema:schema,epaCount:2,epaSum:epa};
  const g={week,opponent,points,opp:17,stats,playerLog:{startSnap:0,trackedSnaps:3,lines:[{id:qb.id,name:qb.name,pos:'QB',stats:{attempts:2,catches:1,yards}},{id:wr.id,name:wr.name,pos:'WR',stats:{targets:2,catches:1,yards}},{id:rb.id,name:rb.name,pos:'RB',stats:{rushAttempts:1,rushYards:4}}]}};
  recordFranchiseCall(g.playerLog,captureFranchiseCall(name,'standard',null),{result:'COMPLETE',gain:yards,epa:{value:epa+.1}},0);
  recordFranchiseCall(g.playerLog,captureFranchiseCall(name,'standard',null),{result:'INCOMPLETE',gain:0,epa:{value:-.1}},1);
  recordFranchiseCall(g.playerLog,captureFranchiseCall('INSIDE ZONE','run',{name:'INSIDE ZONE'}),{result:'HANDOFF',gain:4,epa:null},2);
  return g;
 };
 c.results=[make(1,'MIA','REG STICK'),make(2,'NYJ','LEGACY EPA',24,'v3',123.45,20),make(19,'WRONG ROUND REG','WRONG CALL REG',24,'v4',10,700),make(3,'DUPLICATE A','DUP CALL A',24,'v4',5,800),make(3,'DUPLICATE B','DUP CALL B',24,'v4',5,900),make(4,'BAD SCORE','BAD CALL',999,'v4',4,600)];
 c.postResults=[make(19,'KC','POST FLOOD',27,'v4',-.25,30),make(2,'WRONG ROUND POST','WRONG CALL POST',24,'v4',8,500)];
 c.prior=[{year:1,record:'8-9-0',results:structuredClone(c.results),postResults:structuredClone(c.postResults)}];
 campaigns[kind]=c;persist(CAMPKEY,campaigns);
 return {qbId:qb.id,qbName:qb.name,reg:franchiseFinalRecords(c,'regular').length,post:franchiseFinalRecords(c,'post').length};
};
"""+raw[i:]
def cell(el,k):return el.locator('.franchise-tiles > div').filter(has=el.page.get_by_text(k,exact=True)).first.locator('strong').inner_text()
def not_bad(el):
 text=el.inner_text()
 for value in ['WRONG ROUND','WRONG CALL','DUPLICATE A','DUPLICATE B','DUP CALL A','DUP CALL B','BAD SCORE','BAD CALL','123.45']:
  assert value not in text,(value,text[:1000])
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--disable-gpu','--no-sandbox'])
 for w,kind in [(320,'season'),(390,'dynasty'),(390,'career')]:
  c=b.new_context(viewport={'width':w,'height':844 if w==390 else 658},is_mobile=True,has_touch=True,service_workers='block')
  def route(q):
   if not q.request.url.startswith(base):return q.abort()
   f=urlsplit(q.request.url[len(base):]).path or 'index.html'
   try:q.fulfill(body=html if f=='index.html' else (root/f).read_bytes(),content_type=mimetypes.guess_type(f)[0] or 'application/octet-stream')
   except OSError:q.abort()
  c.route('**/*',route);p=c.new_page();err=[];p.on('pageerror',lambda e:err.append(str(e)));p.goto(base,wait_until='domcontentloaded')
  fixture=p.evaluate('seedRecapSplitAudit',kind);assert fixture['reg']==2 and fixture['post']==1,fixture
  save=lambda:p.evaluate("localStorage.getItem('pg-campaign-v1')");before=save()
  p.locator('#navcareer' if kind=='career' else '#navseason').tap();dlg=p.get_by_role('dialog')
  if kind=='dynasty':dlg.get_by_role('button',name='OPEN DYNASTY HUB').tap()
  dlg.get_by_role('tab',name='Team stats',exact=True).tap()
  calls=dlg.get_by_role('region',name='Called play efficiency');mix=dlg.get_by_role('region',name='Offensive tendencies by game')
  assert calls.get_by_text('Regular season · 2 of 4 finals with complete calls',exact=True).is_visible()
  assert calls.get_by_text('Playoffs · 1 of 1 finals with complete calls',exact=True).is_visible()
  calls.get_by_text('Playoffs · 1 of 1 finals with complete calls',exact=True).tap()
  assert calls.get_by_role('rowheader',name='POST FLOOD Pass').count()==1
  reg=calls.get_by_role('region',name='Regular season called plays')
  legacy=reg.get_by_role('row').filter(has_text='LEGACY EPA').first.locator('td').all_text_contents()
  assert legacy==['2','33.3%','1/2','0','0','0','20','—','0'],legacy
  not_bad(calls)
  assert mix.get_by_text('Regular season · 2 of 4 finals reconciled',exact=True).is_visible()
  assert mix.get_by_text('Playoffs · 1 of 1 finals reconciled',exact=True).is_visible()
  assert 'WRONG ROUND' not in mix.inner_text()
  if os.getenv('RECAP_SCREENSHOTS'):
   calls.scroll_into_view_if_needed();p.screenshot(path=str(Path(os.environ['RECAP_SCREENSHOTS'])/f'{w}-{kind}-calls.png'))
  dlg.get_by_role('tab',name='Recaps',exact=True).tap();recap=dlg.locator('#fp-recaps')
  assert 'Showing 3 of 8 saved game records.' in recap.inner_text()
  not_bad(recap)
  assert recap.get_by_text('Playoffs · Round 1 · KC · W 27–17',exact=True).count()==1
  reg2=recap.get_by_text('Week 2 · NYJ · W 24–17',exact=True);reg2.tap()
  r2=reg2.locator('..');assert cell(r2,'Recorded EPA')=='—'
  assert r2.get_by_text('RECORDED PLAY CALLS · 3',exact=True).count()==1
  reg1=recap.get_by_text('Week 1 · MIA · W 24–17',exact=True);reg1.tap()
  assert cell(reg1.locator('..'),'Recorded EPA')=='+0.40'
  dlg.get_by_role('tab',name='Players',exact=True).tap()
  book=dlg.locator('[data-stat-book]');book.get_by_label('Game split').select_option('regular')
  grid=book.locator('[data-stat-grid]');assert '2 of 6 saved game records are valid unique finals' in grid.inner_text()
  player=grid.locator('[data-stat-player="'+fixture['qbId']+'"]')
  assert player.locator('../..').get_by_text('32',exact=True).count()==1
  player.tap();detail=book.locator('[data-stat-detail]')
  assert detail.get_by_text('GAME LOG · 2',exact=True).is_visible() and 'Week 1 · MIA' in detail.inner_text() and 'Week 2 · NYJ' in detail.inner_text()
  not_bad(detail)
  book.get_by_label('Game split').select_option('post')
  assert '1 of 2 saved game records are valid unique finals' in grid.inner_text()
  player=grid.locator('[data-stat-player="'+fixture['qbId']+'"]');assert player.locator('../..').get_by_text('30',exact=True).count()==1
  player.tap();assert detail.get_by_text('GAME LOG · 1',exact=True).is_visible();not_bad(detail)
  dlg.get_by_role('tab',name='History',exact=True).tap();hist=dlg.locator('#fp-history')
  # Archived card expansion, valid result lists and current-schema EPA only.
  old=hist.locator('summary').filter(has_text='Year 1 · Archived').first;old.tap()
  arch=old.locator('..')
  assert '2 of 6 saved game records are valid unique finals.' in arch.inner_text() and '1 of 2 saved game records are valid unique finals.' in arch.inner_text()
  not_bad(arch)
  assert 'EPA coverage: 1 of 2 finals.' in arch.inner_text()
  assert dlg.locator('#dashbody').evaluate('(e)=>e.scrollWidth<=e.clientWidth+2')
  assert save()==before and not err,err
  print(json.dumps({'width':w,'mode':kind,'validReg':2,'validPost':1,'recapFinals':3,'legacyEPAWithheld':True,'actualPlayerLogRegYards':32,'postYards':30,'archiveScoped':True,'readOnly':True}),flush=True)
  c.close()
 b.close()
