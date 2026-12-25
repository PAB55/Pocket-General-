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
 c.results=[];
 c.week=1;c.quarter=4;c.seconds=1;c.regulation=true;c.points=17;c.defPoints=10;
 c.gameStats=blankStats();c.next={n:0,spot:25,down:1,need:10,seconds:1};c.pending=false;
 restoreCampaign();saveCamp();
};
window.scoringFixture=()=>{
 const c=camp, fixtures=[];
 for(let week=1;week<=18&&fixtures.length<5;week++){
  const f=leagueFixture(c,week);if(f)fixtures.push({week,opponent:f.find(t=>t!==c.team)});
 }
 if(fixtures.length!==5)throw Error('Missing five scheduled club games');
 const bad=fixtures[4],wrong=clubs.find(t=>t!==c.team&&t!==bad.opponent);
 c.results=fixtures.map((f,i)=>({week:f.week,opponent:i===4?wrong:f.opponent,points:70,opp:75,stats:blankStats()}));
 c.week=bad.week;c.pending=true;saveCamp();
 return {fixtures,opponent:fixtures[0].opponent,through:bad.week};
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
  d.get_by_role('tab',name='Leaders').tap()
  scoring=d.get_by_role('region',name='League team scoring',exact=True)
  assert scoring.get_by_text('0 of 32 clubs qualify.',exact=False).is_visible()
  table=scoring.get_by_role('table')
  assert table.locator('tbody tr').count()==32
  assert table.locator('tr.leagueown td').all_text_contents()==['—','0','—','—','—','0','0']
  d.get_by_role('tab',name='Overview').tap();d.get_by_label('Choose franchise team').select_option('BUF')
  d.get_by_role('button',name='START DYNASTY',exact=True).tap()
  p.wait_for_function("recapState().mode==='dynasty'&&recapState().phase==='pre'")
  p.evaluate('recapFixture()')
  p.locator('#vactions').get_by_role('button',name='SNAP BALL',exact=True).tap()
  p.wait_for_function("recapState().phase==='live'")
  assert p.evaluate('recapRelease()')
  p.locator('#vactions [data-pass-style=touch]').tap()
  p.wait_for_function("recapState().pending===true",timeout=20000)
  state=p.evaluate('recapState()');g=state['results'][-1]
  assert g['week']==1 and g['playerLog']['startSnap']==0 and g['playerLog']['trackedSnaps']==1,state
  assert g['stats']['attempts']==1 and g['stats']['epaCount']==1
  p.locator('#navseason').tap();d.get_by_role('button',name='OPEN DYNASTY HUB').tap()
  save=lambda:p.evaluate("localStorage.getItem('pg-campaign-v1')")
  before=save()
  d.get_by_role('tab',name='Leaders').tap()
  scoring=d.get_by_role('region',name='League team scoring',exact=True)
  assert scoring.get_by_text('1 recorded franchise final',exact=False).is_visible()
  table=scoring.get_by_role('table')
  own=table.locator('tr.leagueown td').all_text_contents()
  assert own==[('1–0–0' if g['points']>g['opp'] else '0–1–0' if g['points']<g['opp'] else '0–0–1'),'1',f"{g['points']:.1f}",f"{g['opp']:.1f}",f"{g['points']-g['opp']:+.1f}" if g['points']>g['opp'] else f"{g['points']-g['opp']:.1f}",'1','0'],own
  opp=table.locator('tbody tr').filter(has=p.get_by_role('rowheader',name=g['opponent'],exact=True)).locator('td').all_text_contents()
  assert opp[-2:]==['1','0'],opp
  passing=d.locator('[data-league-leader-book]')
  ownpassing=passing.locator('tr.leagueown')
  assert ownpassing.get_by_text('TEAM TOTAL · Recorded',exact=True).is_visible(),passing.inner_text()
  assert ownpassing.locator('td').all_text_contents()[:6]==[str(1),str(g['stats']['attempts']),str(g['stats']['completions']),str(g['stats']['passYds']),str(g['stats']['td']),str(g['stats']['picks'])]
  assert before==save() and not errors,errors
  p.reload(wait_until='domcontentloaded')
  p.wait_for_function("recapState().pending===true")
  assert p.evaluate('recapState()')['results'][-1]['stats']==g['stats']
  fixture=p.evaluate('scoringFixture()')
  p.locator('#navseason').tap();d.get_by_role('button',name='OPEN DYNASTY HUB').tap()
  before=save()
  d.get_by_role('tab',name='Overview').tap()
  card=d.get_by_role('region',name='League scoring context',exact=True)
  assert card.get_by_text('Scoring and points allowed diverge',exact=True).is_visible(),card.inner_text()
  assert card.get_by_text('70.0 points scored/game',exact=False).is_visible()
  assert card.get_by_text('75.0 points allowed/game',exact=False).is_visible()
  assert card.get_by_text('do not establish a play-calling or defensive explanation.',exact=False).is_visible()
  d.get_by_role('tab',name='Leaders').tap()
  scoring=d.get_by_role('region',name='League team scoring',exact=True)
  table=scoring.get_by_role('table')
  assert scoring.get_by_text('4 of 5 saved regular-season final rows matched',exact=False).is_visible()
  assert scoring.get_by_text('1 invalid or ambiguous scoreboard row excluded',exact=False).is_visible()
  own=table.locator('tr.leagueown td').all_text_contents()
  assert own[0:2]==['0–4–0','4'] and own[2].startswith('70.0') and own[3].startswith('75.0') and own[-3:]==['-5.0','4','0'],own
  region=scoring.get_by_role('region',name='League scoring leaderboard')
  assert region.evaluate('(el)=>el.clientWidth<=el.parentElement.clientWidth+1')
  assert region.evaluate('(el)=>{el.scrollLeft=9999;return el.scrollWidth<=el.clientWidth||el.scrollLeft>0}')
  assert table.locator('[aria-sort=descending]').count()==1
  table.get_by_role('button',name='Sort by Points allowed per game').tap()
  assert table.locator('[aria-sort=ascending]').inner_text().startswith('PA/G')
  assert not table.locator('tbody tr').first.get_attribute('class')=='leagueown'
  table.get_by_role('button',name='Sort by Points allowed per game').tap()
  assert table.locator('[aria-sort=descending]').inner_text().startswith('PA/G')
  assert table.locator('tbody tr').first.get_attribute('class')=='leagueown'
  assert d.locator('[data-league-leader-book]').count()==1
  assert d.locator('#dashbody').evaluate('(el)=>el.scrollWidth<=el.clientWidth+2')
  assert before==save() and not errors,errors
  print(json.dumps({'width':w,'actualGameScore':[g['points'],g['opp']],'actualGameEpa':g['stats']['epaSum'],'ownAndOpponentRecorded':True,'fixtureThrough':fixture['through'],'fixtureOwnFinals':4,'fixtureAmbiguousExcluded':True,'coachingContext':True,'sorting':True,'containedTable':True,'noSaveWrite':True,'reload':True}),flush=True)
  c.close()
 b.close()
