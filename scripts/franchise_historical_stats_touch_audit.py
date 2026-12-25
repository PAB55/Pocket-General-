"""Actual mobile Team Stats drilldown, using isolated read-only legacy/current fixtures."""
import json, mimetypes, os
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1];base='https://pab55.github.io/Pocket-General-/'
raw=(root/'index.html').read_text();i=raw.rindex('})();')
html=raw[:i]+"""
window.seedHistoricalAudit=async kind=>{
 await loadHostedSeason(false);await loadCalibration();await requestRosters();
 const c=ensureRoster(makeCamp(kind,1,[],'BUF'));ensureFranchiseEconomy(c);ensureCPUFranchises(c);
 const st=(a,y,epa,count,release=20)=>({...blankStats(),snaps:20,advancedSnaps:20,classifiedSnaps:20,scrimmageSnaps:20,attempts:a,completions:a-3,passYds:y,td:1,picks:1,readCount:a,releaseSum:release,depthSum:60,tight:1,rushAtt:5,rushYds:30,epaSum:epa,epaCount:count});
 const game=(week,opp,x)=>({week,opponent:opp,points:24,opp:17,stats:x});
 c.results=[game(1,'MIA',st(10,100,0,10)),game(2,'NYJ',st(10,200,2,12)),game(3,'NE',st(10,500,88,15)),game(4,'KC',st(10,600,44,99)),game(5,'KC',st(10,700,4,12)),game(5,'KC',st(10,700,4,12)),game(6,'NE',undefined)];
 delete c.results[2].stats.picks;c.results[2].stats.epaSchema='v3';
 c.postResults=[game(19,'KC',st(8,160,-1,9))];c.gameStats=st(7,9999,30,7);
 campaigns[kind]=c;persist(CAMPKEY,campaigns);
 return {qualified:franchiseFinalRecords(c,'regular').length,passing:franchiseHistoryTotals(franchiseFinalRecords(c,'regular')).passing,epa:franchiseHistoryTotals(franchiseFinalRecords(c,'regular')).epaSum,playoffRating:gameRating(c.postResults[0].stats)};
};
"""+raw[i:]
def tile(el,k):return el.locator('.grid > div').filter(has=el.page.get_by_text(k,exact=True)).first.locator('strong').inner_text()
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
  fixture=p.evaluate('seedHistoricalAudit',kind);assert fixture['qualified']==5 and fixture['passing']==3 and fixture['epa']==2,fixture
  save=lambda:p.evaluate("localStorage.getItem('pg-campaign-v1')")
  before=save();p.locator('#navcareer' if kind=='career' else '#navseason').tap();dlg=p.get_by_role('dialog')
  if kind=='dynasty':dlg.get_by_role('button',name='OPEN DYNASTY HUB').tap()
  dlg.get_by_role('tab',name='Team stats',exact=True).tap()
  grid=dlg.locator('[data-team-grid]');assert grid.locator('tbody tr').count()==5
  assert 'Current-schema EPA recorded in 2 of 5 finals' in grid.inner_text()
  assert grid.locator('tbody tr').filter(has_text='NE').first.locator('td').last.inner_text()=='—'
  summary=dlg.get_by_text('Advanced metrics, game details and scoring rankings',exact=True);summary.tap()
  panel=summary.locator('..')
  text=panel.inner_text();assert '5 of 7 saved regular-season records are valid unique finals.' in text and '22 scored plays in 2 of 5 games' in text and 'League scoring rankings withheld' in text,text
  assert tile(panel,'Passing logs')=='3/5';assert tile(panel,'Passing yards')=='900';assert tile(panel,'Recorded EPA')=='+2.00';assert tile(panel,'PASS YARDS / GAME')=='—'
  assert 'NaN' not in text and '9999' not in text
  panel.get_by_text('WEEK-BY-WEEK GAME LOG · 5 GAMES',exact=True).tap()
  panel.get_by_text('WK 6 · NE · 24–17 · W',exact=True).tap()
  leg=panel.get_by_text('WK 6 · NE · 24–17 · W',exact=True).locator('..')
  assert tile(leg,'Recorded EPA')=='—' and tile(leg,'Passing logs')=='0/1'
  panel.get_by_text('POSTSEASON STATISTICS · 1 GAMES',exact=True).tap()
  post=panel.get_by_text('POSTSEASON STATISTICS · 1 GAMES',exact=True).locator('..')
  assert tile(post,'PASSER RATING')==fixture['playoffRating'] and tile(post,'EST. EPA')=='-1.00'
  panel.get_by_text('CURRENT GAME · WEEK 1',exact=True).tap()
  curr=panel.get_by_text('CURRENT GAME · WEEK 1',exact=True).locator('..')
  assert tile(curr,'PASS YARDS')=='9999'
  assert dlg.locator('#dashbody').evaluate('(e)=>e.scrollWidth<=e.clientWidth+2')
  assert save()==before and not err,err
  if os.getenv('HISTORY_SCREENSHOTS'):
   summary.scroll_into_view_if_needed();p.screenshot(path=str(Path(os.environ['HISTORY_SCREENSHOTS'])/f'{w}-{kind}-advanced.png'))
  print(json.dumps({'width':w,'mode':kind,'validFinals':5,'passingLogs':3,'passingYards':900,'epaGames':2,'epa':2,'playoffRating':fixture['playoffRating'],'readonly':True}),flush=True)
  c.close()
 b.close()
