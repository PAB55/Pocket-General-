import json,mimetypes,os
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
repo=Path(os.environ.get('PG_FRANCHISE_SRC','.')).resolve();url='https://pab55.github.io/Pocket-General-/'
s=(repo/'index.html').read_text();i=s.rindex('})();')
s=s[:i]+"""
window.fhInspect=()=>({mode,phase,statsKey:CAMPKEY,hasDynasty:!!campaigns.dynasty,hasCareer:!!campaigns.career,stats:camp?.stats});
window.fhFixture=()=>{
 const c=campaigns.dynasty,q=rosterStarters(c,'QB')[0],r=rosterReceivers(c)[0],r2=rosterReceivers(c)[1];
 const line={...blankStats(),snaps:19,completions:7,attempts:11,passYds:136,td:2,picks:1,sacks:2,readCount:11,epaCount:11,epaSum:3.4};
 Object.assign(q.stats,{snaps:11,catches:7,attempts:11,yards:136,td:2,picks:1,sacks:2});
 Object.assign(r.stats,{snaps:11,targets:4,catches:3,yards:67,td:1});
 Object.assign(r2.stats,{snaps:11,targets:7,catches:4,yards:69,td:1});
 c.results=[{week:1,opponent:opponent(c),points:20,opp:17,stats:line,playerLog:{startSnap:0,trackedSnaps:19,lines:[{id:q.id,name:q.name,pos:'QB',stats:{attempts:11,catches:7,yards:136,td:2,picks:1,sacks:2}},{id:r.id,name:r.name,pos:r.pos,stats:{targets:4,catches:3,yards:67,td:1}},{id:r2.id,name:r2.name,pos:r2.pos,stats:{targets:7,catches:4,yards:69,td:1}}]}}];c.week=2;Object.assign(c.stats,line);
 saveCamp();
 return {q:q.name,r:r.name,rid:r.id};
};
"""+s[i:]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--disable-gpu'])
 for w,h in [(320,658),(390,844)]:
  c=b.new_context(viewport={'width':w,'height':h},device_scale_factor=2,is_mobile=True,has_touch=True,service_workers='block')
  def route(r):
   if not r.request.url.startswith(url):return r.abort()
   f=urlsplit(r.request.url[len(url):]).path or 'index.html'
   try:r.fulfill(status=200,body=s if f=='index.html' else (repo/f).read_bytes(),content_type=mimetypes.guess_type(f)[0] or 'application/octet-stream')
   except OSError:r.abort()
  c.route('**/*',route);p=c.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
  p.goto(url,wait_until='domcontentloaded')
  p.locator('#navseason').tap()
  d=p.get_by_role('dialog')
  d.get_by_role('button',name='OPEN DYNASTY HUB').tap()
  assert d.get_by_role('tab',name='Overview').get_attribute('aria-selected')=='true'
  assert d.get_by_role('tab').count()==10
  d.get_by_role('tab',name='Leaders').tap()
  assert d.get_by_text('Complete a regular-season game to unlock league passing leaders.').is_visible()
  d.get_by_role('tab',name='Overview').tap()
  d.get_by_label('Choose franchise team').select_option('BUF')
  d.get_by_role('button',name='START DYNASTY',exact=True).tap()
  p.wait_for_function("fhInspect().mode==='dynasty'&&fhInspect().phase==='pre'")
  assert p.get_by_label('Control style',exact=True).input_value()=='both'
  f=p.evaluate('fhFixture()'); key=p.evaluate('fhInspect().statsKey')
  get=lambda:p.evaluate('k=>localStorage.getItem(k)',key)
  prior=get(); snapshot=json.loads(prior);assert 'dynasty' in snapshot and 'career' not in snapshot
  p.locator('#navseason').tap();d.get_by_role('button',name='OPEN DYNASTY HUB').tap()
  assert d.get_by_role('heading',name='BUF Franchise').is_visible()
  d.get_by_role('tab',name='Standings').tap();assert d.get_by_text('AFC East',exact=True).is_visible()
  d.get_by_role('tab',name='Leaders').press('ArrowRight');assert d.get_by_role('tab',name='Team stats').get_attribute('aria-selected')=='true'
  book=d.locator('[data-team-book]');assert book.get_by_label('Team game split').input_value()=='regular'
  assert book.get_by_text('136',exact=True).first.is_visible()
  d.get_by_role('tab',name='Leaders').tap()
  row=d.get_by_role('region',name='League passing leaderboard').locator('tr.leagueown')
  assert row.get_by_role('cell',name='136',exact=True).is_visible()
  d.get_by_role('tab',name='Players').tap()
  assert d.get_by_role('heading',name=f['q']+' QB',exact=True).is_visible()
  assert d.get_by_role('heading',name=f['r']+' WR',exact=True).is_visible() or d.get_by_text(f['r'],exact=False).is_visible()
  player_book=d.locator('[data-stat-book]');player_book.get_by_label('Stat category').select_option('receiving')
  assert player_book.locator('[data-stat-player="'+f['rid']+'"]').locator('../..').get_by_text('67',exact=True).is_visible()
  d.get_by_role('tab',name='Roster').tap()
  assert d.get_by_text('ROSTER & DEVELOPMENT',exact=True).is_visible()
  d.get_by_role('tab',name='Front office').tap()
  assert d.get_by_text('FRONT OFFICE · MODELED ECONOMY',exact=True).is_visible()
  assert get()==prior, 'viewing tabs mutated save'
  assert p.evaluate("(()=>{const a=document.querySelector('#dashbody');return a.scrollWidth<=a.clientWidth+2})()")
  d.get_by_role('button',name='RESUME DYNASTY',exact=True).tap()
  p.wait_for_function("fhInspect().phase==='pre'")
  assert p.locator('#vactions').get_by_role('button',name='SNAP BALL',exact=True).is_visible()
  p.locator("#vactions").get_by_role("button",name="SNAP BALL",exact=True).tap()
  p.wait_for_function("fhInspect().phase!=='pre'")
  assert not errors,errors
  print(json.dumps({'width':w,'height':h,'playerStats':True,'keyboardTabs':True,'recordedLeader136':True,'savedStateUnchanged':True,'resume':True}),flush=True)
  c.close()
 b.close()
