"""Actual responsive Franchise story/standings UI from isolated saved records."""
import json,mimetypes,os
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1];base='https://pab55.github.io/Pocket-General-/'
mode=os.getenv('EXPECT_SCOREBOARD','candidate')
raw=(root/'index.html').read_text();i=raw.rindex('})();')
html=raw[:i]+"""
window.seedScoreboardStoryAudit=async kind=>{
 await loadHostedSeason(false);await loadCalibration();await requestRosters();
 const c=ensureRoster(makeCamp(kind,2,[],'BUF'));ensureFranchiseEconomy(c);ensureCPUFranchises(c);
 const entered=c.schedule.flatMap((week,i)=>week.some(g=>g.includes(c.team))?[{week:i+1,fixture:week.find(g=>g.includes(c.team))}]:[]).slice(0,7);
 const make=(n,points,opp=17,rival=null)=>({week:entered[n].week,opponent:rival||entered[n].fixture.find(t=>t!==c.team),points,opp,stats:{...blankStats()}});
 const ok=[make(0,24),make(1,13,20)];
 c.results=[...ok,make(2,31),make(2,32),make(3,999),make(4,48,7,'NOT SCHEDULED'),make(5,25,null),{...make(0,50),week:19,opponent:'WRONG ROUND REG'}];
 c.postResults=[{...make(0,100),week:2,opponent:'WRONG ROUND POST'},{...make(0,40),week:19,opponent:'DUP POST A'},{...make(0,50),week:19,opponent:'DUP POST B'}];
 c.week=entered[6].week;c.pending=false;
 campaigns[kind]=c;persist(CAMPKEY,campaigns);
 const st=leagueStandings(c),sc=leagueScoringModel(c,st),own=st.divisions.flatMap(d=>d.teams).find(x=>x.team===c.team);
 return {record:winRecord(c),own,score:sc.rows.find(x=>x.team===c.team),excluded:sc.excluded,timeline:franchiseWireTimeline(c,st.divisions[leagueDivision(c.team)],st.games),story:franchiseStorylines(c,st.divisions[leagueDivision(c.team)]),valid:ok.map(g=>g.week),invalid:entered.slice(2,6).map(x=>x.week)};
};
"""+raw[i:]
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
  f=p.evaluate('seedScoreboardStoryAudit',kind);save=lambda:p.evaluate("localStorage.getItem('pg-campaign-v1')");before=save()
  p.locator('#navcareer' if kind=='career' else '#navseason').tap();dlg=p.get_by_role('dialog')
  if kind=='dynasty':dlg.get_by_role('button',name='OPEN DYNASTY HUB').tap()
  dlg.get_by_role('tab',name='Overview',exact=True).tap();overview=dlg.locator('#fp-overview')
  banner=dlg.locator('.franchise-banner').inner_text();wire=overview.get_by_role('region',name='Franchise storylines')
  timeline=wire.locator('.pg-wire-timeline');timeline.locator('summary').tap()
  overviewText=overview.inner_text();wireText=wire.inner_text();timelines=timeline.locator('article').count()
  dlg.get_by_role('tab',name='Standings',exact=True).tap();stand=dlg.locator('#fp-standings')
  ownrow=stand.locator('tr.leagueown').first;standCells=ownrow.locator('td').all_text_contents()
  dlg.get_by_role('tab',name='Leaders',exact=True).tap();score=dlg.get_by_role('region',name='League team scoring')
  leaderCells=score.locator('tr.leagueown').first.locator('td').all_text_contents()
  print(json.dumps({'width':w,'kind':kind,'record':f['record'],'banner':banner,'standings':standCells,'leaders':leaderCells,'timeline':timelines,'wire':wireText,'invalid':f['invalid'],'excluded':f['excluded'],'errors':err},ensure_ascii=False),flush=True)
  if mode=='baseline':
   assert f['record']!='1-1-0' and standCells[:3]!=['1','1','0'] and timelines>2 and '999' in overviewText and '999' in wireText
  else:
   assert f['record']=='1-1-0' and '1-1-0' in banner
   assert standCells==['1','1','0','37','37'],standCells
   assert leaderCells[0]=='1–1–0',leaderCells
   assert timelines==2 and 'Showing' in wireText,wireText
   assert '999' not in overviewText and 'WRONG ROUND' not in wireText and 'DUP POST' not in wireText and 'NOT SCHEDULED' not in wireText
   assert overviewText.count('UNVERIFIED FINAL')==4,overviewText
   assert f['excluded']==4,f
   assert '4 invalid or ambiguous scoreboard rows excluded.' in score.inner_text()
   assert all(f['own'][k]==f['score'][k] for k in ['w','l','t','pf','pa'])
  assert before==save() and not err,err
  c.close()
 b.close()
