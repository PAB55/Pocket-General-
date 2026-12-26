import json,mimetypes,os
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
src=Path(os.environ.get('PG_FRANCHISE_SRC',Path(__file__).resolve().parents[1])).resolve()
url='https://pab55.github.io/Pocket-General-/'
s=(src/'index.html').read_text();i=s.rindex('})();')
hook="""
window.recapFixture=()=>{
 const c=camp, players=rosterReceivers(c).filter(Boolean),unique=[...new Map(players.map(p=>[p.id,p])).values()];
 const lines=unique.map((p,i)=>({id:p.id,name:p.name,pos:p.pos,stats:{targets:2,catches:1,yards:10,...(p.pos==='RB'?{rushAttempts:3,rushYards:12,rushTD:1}:{})}}));
 const retired={id:'past-only',name:players[1].name,pos:'WR',stats:{targets:3,catches:1,yards:-5}};
 const f=(week,lines,partial=false,legacy=false)=>{
  const sum=k=>lines.reduce((n,p)=>n+(p.stats[k]||0),0),qb={id:'fixture-passer',name:'Fixture passer',pos:'QB',stats:{attempts:sum('targets'),catches:sum('catches'),yards:sum('yards'),td:sum('td')}};
  const stats=legacy?{}:{snaps:24,attempts:qb.stats.attempts,completions:qb.stats.catches,passYds:qb.stats.yards,td:qb.stats.td,picks:0,sacks:0,readCount:qb.stats.attempts,away:0,rushAtt:sum('rushAttempts'),rushYds:sum('rushYards'),rushTD:sum('rushTD')};
  return {week,opponent:'NYJ',points:21,opp:17,stats,playerLog:{startSnap:partial?1:0,trackedSnaps:partial?23:24,lines:[...lines,qb]}};
 };
 c.year=2;c.prior=[{year:1,record:'2-1-0',results:[f(1,[...lines,retired]),f(2,[...lines.map(p=>({...p,stats:{targets:2,catches:2,yards:999}}))],true),f(3,[...lines.map(p=>({...p,stats:{targets:2,catches:2,yards:888}}))],false,true)],postResults:[f(19,unique.map(p=>({id:p.id,name:p.name,pos:p.pos,stats:{targets:1,catches:1,yards:7}})))],draftClass:{team:c.team,picks:unique.map((p,i)=>({id:p.id,name:p.name,pos:p.pos,round:i+1,slot:9}))}}];
 c.results=[];c.week=1;c.quarter=4;c.seconds=1;c.regulation=true;c.points=17;c.defPoints=10;
 c.gameStats=blankStats();c.next={n:0,spot:25,down:1,need:10,seconds:1};c.pending=false;
 restoreCampaign();saveCamp();return {ids:unique.map(p=>p.id),rb:unique.find(p=>p.pos==='RB')?.id};
};
window.recordBookEvidence=()=>franchiseRecordBookModel(camp);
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
  d.get_by_role('tab',name='Overview').tap();d.get_by_label('Choose franchise team').select_option('BUF')
  d.get_by_role('button',name='START DYNASTY',exact=True).tap()
  p.wait_for_function("recapState().mode==='dynasty'&&recapState().phase==='pre'")
  fixture=p.evaluate('recapFixture()')
  p.locator('#vactions').get_by_role('button',name='SNAP BALL',exact=True).tap()
  p.wait_for_function("recapState().phase==='live'")
  assert p.evaluate('recapRelease()')
  p.locator('#vactions [data-pass-style=touch]').tap()
  p.wait_for_function("recapState().pending===true",timeout=20000)
  state=p.evaluate('recapState()');g=state['results'][-1]
  assert g['stats']['attempts']==1 and g['stats']['epaCount']==1 and g['playerLog']['trackedSnaps']==1
  target=next(x for x in g['playerLog']['lines'] if x['pos']!='QB' and x['stats'].get('targets')==1)
  assert target['id'] in fixture['ids'],(target,fixture)
  p.locator('#navseason').tap();d.get_by_role('button',name='OPEN DYNASTY HUB').tap()
  save=lambda:p.evaluate("localStorage.getItem('pg-campaign-v1')")
  before=save()
  d.get_by_role('tab',name='History').tap()
  recordbook=d.get_by_role('region',name='Recorded franchise record book')
  assert recordbook.is_visible()
  evidence=p.evaluate('recordBookEvidence()')
  assert evidence['regular']['complete']==2 and evidence['regular']['verified']==4 and evidence['post']['complete']==1,evidence
  reg=recordbook.get_by_role('region',name='Regular-season records')
  actual={r.locator('th').inner_text():r.locator('td').first.inner_text() for r in reg.locator('tbody tr').all()}
  expected={r['label']:str(r['value']) for r in evidence['regular']['metrics'] if r['value'] is not None}
  assert actual==expected,(actual,expected)
  assert '999' not in recordbook.inner_text() and '888' not in recordbook.inner_text()
  assert reg.evaluate('(el)=>el.clientWidth<=el.parentElement.clientWidth+1')
  recordbook.get_by_text('Playoff records',exact=True).tap()
  post=recordbook.get_by_role('region',name='Playoff records')
  assert post.is_visible() and post.get_by_role('table').get_by_role('rowheader',name='Receiving yards',exact=True).is_visible()
  assert before==save() and not errors,errors
  d.get_by_role('tab',name='Players').tap();book=d.locator('[data-stat-book]')
  book.get_by_label('Stat category').select_option('receiving')
  book.locator('[data-stat-player="'+target['id']+'"]').tap()
  detail=book.locator('[data-stat-detail]')
  detail.get_by_role('button',name='View career stats').tap()
  assert d.get_by_role('tab',name='History').get_attribute('aria-selected')=='true'
  picker=d.get_by_label('Player across seasons');assert picker.input_value()==target['id'] and picker.is_visible()
  history=d.get_by_role('region',name='Individual player season history')
  ledger=history.get_by_role('region',name='Recorded career ledger')
  reg=ledger.get_by_role('region',name='Regular season · receiving career ledger');table=reg.get_by_role('table')
  curr=table.locator('tbody tr').filter(has=p.get_by_role('rowheader',name='Year 2 · Current',exact=True)).locator('td').all_text_contents()
  a=target['stats'];k=a.get('catches',0);y=a.get('yards',0);td=a.get('td',0)
  assert curr==['1/1','1',f'{k}/1',str(y),str(td),f'{100*k:.1f}%',f'{y:.1f}'],curr
  old=table.locator('tbody tr').filter(has=p.get_by_role('rowheader',name='Year 1',exact=True)).locator('td').all_text_contents()
  assert old==['1/3','1','1/2','10','0','50.0%','5.0'],old
  total=table.locator('tfoot td').all_text_contents()
  assert total==['2/4','2',f'{k+1}/3',str(y+10),str(td),f'{100*(k+1)/3:.1f}%',f'{(y+10)/3:.1f}'],total
  post=ledger.get_by_role('region',name='Playoffs · receiving career ledger').get_by_role('table')
  assert post.locator('tfoot td').all_text_contents()==['1/1','1','1/1','7','0','100.0%','7.0']
  assert '999' not in ledger.inner_text() and '888' not in ledger.inner_text()
  assert reg.evaluate('(el)=>el.clientWidth<=el.parentElement.clientWidth+1')
  assert reg.evaluate('(el)=>{el.scrollLeft=9999;return el.scrollWidth<=el.clientWidth||el.scrollLeft>0}')
  assert before==save() and not errors,errors
  picker.select_option('past-only');past=ledger.get_by_role('region',name='Regular season · receiving career ledger').get_by_role('table')
  assert past.locator('tfoot td').all_text_contents()==['2/4','1','1/3','-5','0','33.3%','-1.7']
  assert history.get_by_text('Not on current roster; status outside this save is unknown.',exact=True).is_visible()
  picker.select_option(fixture['rb']);rushing=ledger.get_by_role('region',name='Regular season · rushing career ledger').get_by_role('table')
  assert rushing.locator('tfoot td').all_text_contents()==['2/4','1','3','12','1','4.0']
  assert before==save() and not errors
  # Existing archived draft link must open the same identity and same ledger after reload.
  p.reload(wait_until='domcontentloaded');p.wait_for_function("recapState().pending===true")
  p.locator('#navseason').tap();d.get_by_role('button',name='OPEN DYNASTY HUB').tap()
  before=save();d.get_by_role('tab',name='History').tap()
  oldyear=d.locator('#fp-history > details').filter(has=p.get_by_text('Year 1',exact=False)).first
  oldyear.locator('summary').first.tap()
  draft=oldyear.get_by_label('Archived draft class');draft.locator('summary').tap()
  draft.locator('[data-draft-history-player="'+target['id']+'"]').tap()
  assert d.get_by_label('Player across seasons').input_value()==target['id']
  assert d.get_by_role('region',name='Recorded career ledger').get_by_role('region',name='Regular season · receiving career ledger').locator('tfoot td').all_text_contents()==total
  assert d.locator('#dashbody').evaluate('(el)=>el.scrollWidth<=el.clientWidth+2')
  assert save()==before and not errors,errors
  print(json.dumps({'width':w,'actualGameTargets':g['stats']['readCount'],'actualGameEpa':g['stats']['epaSum'],'identityDeepLink':True,'draftDeepLinkAfterReload':True,'pooledCareer':total,'separatePlayoff':True,'retiredSameNameExcluded':True,'rushingCategory':True,'partialLegacyExcluded':True,'noSaveWrite':True,'containedTable':True,'recordBook':True,'recordCoverage':[evidence['regular']['complete'],evidence['regular']['verified'],evidence['post']['complete']]}),flush=True)
  c.close()
 b.close()
