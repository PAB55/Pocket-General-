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
window.mixFixture=()=>{
 const c=camp,m=(week,attempts,handoffs)=>({week,opponent:'NYJ',points:14,opp:7,
  stats:{...blankStats(),snaps:20,advancedSnaps:20,classifiedSnaps:20,scrimmageSnaps:20,attempts,handoffAtt:handoffs,rushAtt:handoffs}});
 c.results=[m(1,16,4),m(2,9,11)];c.week=2;saveCamp();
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
  card=d.get_by_role('region',name='Offensive snap mix')
  assert card.count()==1 and card.is_visible()
  assert card.get_by_text('1 recorded scrimmage snap',exact=True).is_visible()
  assert card.get_by_text('Pass attempts',exact=True).is_visible()
  d.get_by_role('tab',name='Team stats').tap()
  book=d.get_by_role('region',name='Offensive tendencies by game')
  assert book.get_by_text('Regular season · 1 of 2 finals reconciled',exact=True).is_visible()
  table=book.get_by_role('table')
  assert table.locator('tbody tr').nth(0).locator('td').all_text_contents()==['1','1','0','0','0','0','0.0%']
  assert table.get_by_text('Not recorded or incomplete',exact=True).count()==1
  region=book.get_by_role('region',name='Regular season offensive snap mix')
  assert region.evaluate('(el)=>el.clientWidth<=el.parentElement.clientWidth+1')
  assert region.evaluate('(el)=>{el.scrollLeft=9999;return el.scrollWidth<=el.clientWidth||el.scrollLeft>0}')
  assert not errors and before==save(),errors
  p.reload(wait_until='domcontentloaded')
  p.wait_for_function("recapState().pending===true")
  assert p.evaluate('recapState()')['results'][-1]['stats']==g['stats']
  p.evaluate('mixFixture()')
  p.locator('#navseason').tap();d.get_by_role('button',name='OPEN DYNASTY HUB').tap()
  before=save()
  d.get_by_role('tab',name='Recaps').tap()
  note=d.get_by_role('region',name='Offensive snap mix').first
  assert note.get_by_text('Designed-run share rose 35.0 percentage points',exact=True).is_visible()
  assert note.get_by_text('Week 1: 4/20 scrimmage snaps; Week 2: 11/20.',exact=False).is_visible()
  assert before==save() and not errors
  print(json.dumps({'storylineFixtureValidated':True,'width':w,'realGame':g['stats'],'legacyExcluded':True,'savedAfterReload':True,'noSaveWrite':True,'containedTable':True}),flush=True)
  c.close()
 b.close()
