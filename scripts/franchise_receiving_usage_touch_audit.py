import json,mimetypes,os
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
src=Path(os.environ.get('PG_FRANCHISE_SRC',Path(__file__).resolve().parents[1])).resolve()
url='https://pab55.github.io/Pocket-General-/'
s=(src/'index.html').read_text();i=s.rindex('})();')
hook="""
window.recapFixture=()=>{
 const c=camp;
 const qb=rosterStarters(c,'QB')[0];
 c.roster.push(...['Audit Backup','Audit Third'].map((name,i)=>({...qb,id:'audit-qb-'+i,name,stats:{...qb.stats,attempts:4,catches:i+2,yards:30+i,td:0,picks:0,sacks:0}})));
 c.results=[{week:1,opponent:'NYJ',points:7,opp:10,stats:{passYds:51,epaCount:4,epaSum:.8}}];
 c.week=2;c.quarter=4;c.seconds=1;c.regulation=true;c.points=17;c.defPoints=10;
 c.gameStats=blankStats();c.next={n:0,spot:25,down:1,need:10,seconds:1};c.pending=false;
 restoreCampaign();saveCamp();
};
window.targetFixture=()=>{
 const c=camp;
 const g=(week,players,partial=false)=>{
  const sum=k=>players.reduce((n,p)=>n+p.stats[k],0);
  return {week,opponent:'NYJ',points:14,opp:7,stats:{...blankStats(),snaps:20,attempts:sum('targets')+1,away:1,readCount:sum('targets'),completions:sum('catches'),passYds:sum('yards'),td:sum('td')},
   playerLog:{startSnap:partial?1:0,trackedSnaps:partial?19:20,lines:players}};
 };
 const p=(id,name,targets,catches,yards,td=0)=>({id,name,pos:'WR',stats:{targets,catches,yards,td}});
 c.results=[g(1,[p('test-a','Audit <WR A>',8,5,46,1),p('test-b','Audit WR B',2,2,-3)]),g(2,[p('test-a','Audit <WR A>',2,1,7),p('test-b','Audit WR B',10,6,62,1)]),g(3,[p('test-b','Audit WR B',4,3,20)],true)];
 c.postResults=[g(19,[p('test-b','Audit WR B',5,2,15)])];c.week=3;saveCamp();
};
window.matchFixture=()=>{
 const opp=opponent(camp),fixture=leagueFixture(camp),st=leagueStandings(camp);
 return {opp,title:fixture.join(' @ '),through:st.through};
};
window.recapState=()=>({phase,mode,play:record?.result,snap:camp?.next?.n,week:camp?.week,pending:camp?.pending,results:camp?.results,log:camp?.playerGameLog});
window.recapRelease=()=>{
 if(phase!=='live')return false;
 t=.90;playbackStamp=performance.now()+1000;choose(1);
 return phase==='choose';
};
"""
s=s[:i]+hook+s[i:]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--disable-gpu'])
 for w,h in [(320,658),(390,844)]:
  c=b.new_context(viewport={'width':w,'height':h},device_scale_factor=2,is_mobile=True,has_touch=True,service_workers='block')
  def route(r):
   if not r.request.url.startswith(url):return r.abort()
   f=urlsplit(r.request.url[len(url):]).path or 'index.html'
   try:r.fulfill(status=200,body=s if f=='index.html' else (src/f).read_bytes(),content_type=mimetypes.guess_type(f)[0] or 'application/octet-stream')
   except OSError:r.abort()
  c.route('**/*',route);p=c.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
  p.goto(url,wait_until='domcontentloaded');p.locator('#navseason').tap()
  d=p.get_by_role('dialog');d.get_by_role('button',name='OPEN DYNASTY HUB').tap()
  assert not d.get_by_role('region',name='Weekly matchup').count()
  d.get_by_role('tab',name='Recaps').tap()
  assert d.get_by_text('Finish a game to see your weekly recap',exact=False).is_visible()
  d.get_by_role('tab',name='Overview').tap();d.get_by_label('Choose franchise team').select_option('BUF')
  d.get_by_role('button',name='START DYNASTY',exact=True).tap()
  p.wait_for_function("recapState().mode==='dynasty'&&recapState().phase==='pre'")
  m=d.get_by_role('region',name='Weekly matchup')
  p.locator('#navseason').tap();d.get_by_role('button',name='OPEN DYNASTY HUB').tap()
  d.get_by_role('tab',name='Overview').tap()
  assert m.get_by_text(p.evaluate('matchFixture().title'),exact=True).is_visible()
  assert m.get_by_text('No completed games yet.',exact=False).is_visible()
  assert m.get_by_role('cell',name='—',exact=True).count()==8
  d.get_by_role('button',name='RESUME DYNASTY',exact=True).tap()
  p.evaluate('recapFixture()')
  p.locator('#navseason').tap();d.get_by_role('button',name='OPEN DYNASTY HUB').tap()
  d.get_by_role('tab',name='Overview').tap()
  assert m.get_by_text(p.evaluate('matchFixture().title'),exact=True).is_visible()
  assert m.get_by_text('Through week 1.',exact=False).is_visible()
  assert m.get_by_role('cell',name='0–1–0',exact=True).count()>=1
  assert m.locator('table').evaluate('(el)=>el.scrollWidth<=el.parentElement.clientWidth+1')
  d.get_by_role('button',name='RESUME DYNASTY',exact=True).tap()
  p.locator('#vactions').get_by_role('button',name='SNAP BALL',exact=True).tap()
  p.wait_for_function("recapState().phase==='live'")
  assert p.evaluate('recapRelease()')
  p.locator('#vactions [data-pass-style=touch]').tap()
  p.wait_for_function("recapState().pending===true",timeout=20000)
  state=p.evaluate('recapState()');g=state['results'][-1]
  assert g['week']==2 and g['playerLog']['startSnap']==0 and g['playerLog']['trackedSnaps']==1,state
  assert any(x['pos']=='QB' and x['stats']['attempts']==1 for x in g['playerLog']['lines']),g
  assert g['stats']['attempts']==1 and g['stats']['epaCount']==1
  p.locator('#navseason').tap();d.get_by_role('button',name='OPEN DYNASTY HUB').tap()
  save=lambda:p.evaluate("localStorage.getItem('pg-campaign-v1')")
  before=save()
  assert not m.count()
  d.get_by_role('tab',name='Recaps').tap()
  assert d.get_by_text('PLAYER BOX SCORE',exact=True).first.is_visible()
  assert d.get_by_text('W 17–10',exact=False).first.is_visible() or "W " in d.locator('#fp-recaps').inner_text()
  d.locator('#fp-recaps summary').filter(has_text='Week 1').tap()
  assert d.get_by_text('No player game log was recorded for this game.',exact=True).is_visible()
  card=d.get_by_role('region',name='Receiving workload',exact=True)
  assert card.count()==1 and card.is_visible(),d.locator('#fp-recaps').inner_text()
  assert card.get_by_text('1 of 1 targeted throws (100.0%).',exact=False).is_visible()
  d.get_by_role('tab',name='Team stats').tap()
  book=d.get_by_role('region',name='Receiving workload by player')
  assert book.get_by_text('Regular season · 1 of 2 finals reconciled',exact=True).is_visible()
  table=book.get_by_role('table')
  assert table.locator('tbody tr').count()==1
  assert table.locator('tbody tr td').all_text_contents()[:3]==['1','1','100.0%']
  assert not errors and before==save(),errors
  p.reload(wait_until='domcontentloaded')
  p.wait_for_function("recapState().pending===true")
  assert p.evaluate('recapState()')['results'][-1]['stats']==g['stats']
  p.evaluate('targetFixture()')
  p.locator('#navseason').tap();d.get_by_role('button',name='OPEN DYNASTY HUB').tap()
  before=save()
  d.get_by_role('tab',name='Team stats').tap()
  book=d.get_by_role('region',name='Receiving workload by player')
  assert book.get_by_text('Regular season · 2 of 3 finals reconciled',exact=True).is_visible()
  table=book.get_by_role('table').first
  assert table.get_by_text('Audit WR B',exact=False).is_visible()
  assert table.locator('tbody tr').nth(0).locator('td').all_text_contents()==['2','12','54.5%','8','59','4.9','1']
  assert table.locator('tbody tr').nth(1).locator('td').all_text_contents()==['2','10','45.5%','6','53','5.3','1']
  assert table.get_by_text('Audit <WR A>',exact=False).is_visible()
  reg=book.get_by_role('region',name='Regular season receiving target share')
  assert reg.evaluate('(el)=>el.clientWidth<=el.parentElement.clientWidth+1')
  assert reg.evaluate('(el)=>{el.scrollLeft=9999;return el.scrollWidth<=el.clientWidth||el.scrollLeft>0}')
  book.get_by_text('Playoffs · 1 of 1 finals reconciled',exact=True).tap()
  assert book.get_by_role('region',name='Playoffs receiving target share').get_by_role('table').locator('tbody tr td').all_text_contents()==['1','5','100.0%','2','15','3.0','0']
  assert before==save() and not errors
  d.get_by_role('tab',name='Recaps').tap()
  recap=d.locator('#fp-recaps summary').filter(has_text='Week 2');recap.tap()
  assert d.get_by_text('Audit WR B’s target share rose 63.3 percentage points',exact=True).is_visible()
  assert d.get_by_text('Week 1: 2/10 targets; Week 2: 10/12.',exact=False).is_visible()
  assert before==save() and not errors
  print(json.dumps({'width':w,'actualGameTargets':g['stats']['readCount'],'actualGameEpa':g['stats']['epaSum'],'fixtureSummary':True,'roleChangeFixture':True,'partialExcluded':True,'legacyExcluded':True,'separatePlayoffs':True,'savedAfterReload':True,'noSaveWrite':True,'containedTable':True}),flush=True)
  c.close()
 b.close()
