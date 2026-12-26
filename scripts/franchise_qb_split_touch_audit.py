"""Read-only regular/playoff comparison from isolated saved-game fixtures, real tabs."""
import json,mimetypes,os
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1];base='https://pab55.github.io/Pocket-General-/'
raw=(root/'index.html').read_text();i=raw.rindex('})();')
html=raw[:i]+"""
window.seedSplitAudit=async kind=>{
 await loadHostedSeason(false);await loadCalibration();await requestRosters();
 const c=ensureRoster(makeCamp(kind,1,[],'BUF'));ensureFranchiseEconomy(c);ensureCPUFranchises(c);
 const st=(a,y,release,depth,tight,away=0)=>({...blankStats(),snaps:20,attempts:a,completions:a-3,passYds:y,td:1,picks:1,away,readCount:a-away,releaseSum:release,depthSum:depth,tight});
 const game=(week,opp,x)=>({week,opponent:opp,points:24,opp:17,stats:x});
 c.results=[game(1,'MIA',st(10,100,20,60,1)),game(2,'NYJ',st(10,130,24,80,3)),game(3,'NE',st(10,500,20,60,1)),game(4,'KC',st(10,600,20,60,1)),game(4,'KC',st(10,700,20,60,1))];
 delete c.results[2].stats.releaseSum;
 c.postResults=[game(19,'KC',st(8,160,22.4,96,2))];
 c.gameStats=st(7,9999,7,7,3);
 campaigns[kind]=c;persist(CAMPKEY,campaigns);
 return {regular:franchiseQBStyleSplit(c,'regular'),post:franchiseQBStyleSplit(c,'post'),regularRating:gameRating(franchiseQBStyleSplit(c,'regular').stats),postRating:gameRating(franchiseQBStyleSplit(c,'post').stats)};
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
  fixture=p.evaluate('seedSplitAudit',kind);assert fixture['regular']['qualified']==2 and fixture['post']['qualified']==1,fixture
  save=lambda:p.evaluate("localStorage.getItem('pg-campaign-v1')")
  before=save();p.locator('#navcareer' if kind=='career' else '#navseason').tap();dlg=p.get_by_role('dialog')
  if kind=='dynasty':dlg.get_by_role('button',name='OPEN DYNASTY HUB').tap()
  dlg.get_by_role('tab',name='Team stats',exact=True).tap()
  book=dlg.locator('[data-team-book]');panel=book.locator('[data-team-qb-style]');grid=book.locator('[data-team-grid]')
  panel.get_by_text('QB comparison · Regular-season finals',exact=True).tap()
  txt=panel.inner_text();assert '2 of 5 saved regular-season game records qualified.' in txt and '20 targeted passes' in txt and 'Your regular-season finals · qualified games · 20 attempts' in txt and fixture['regularRating'] in txt,txt
  assert 'Current game excluded' in txt and '9999' not in txt
  panel.get_by_text('Compare all three depth references',exact=True).tap()
  cells=panel.get_by_role('list',name='Target-depth benchmarks and context').get_by_role('listitem').first.locator('dd').all_text_contents();assert cells==['2.20 s','20.0%','7.0 yd','—'],cells
  assert 'Remove-one-throw check unavailable' in panel.inner_text()
  header=grid.locator('th button').evaluate_all("els=>els.map(b=>({text:b.textContent,whiteSpace:getComputedStyle(b).whiteSpace,overflowWrap:getComputedStyle(b).overflowWrap,width:b.getBoundingClientRect().width,height:b.getBoundingClientRect().height,scrollWidth:b.scrollWidth,clientWidth:b.clientWidth}))")
  assert all(r['whiteSpace']=='nowrap' and r['height']<60 for r in header),header
  assert grid.locator('.pg-stat-scroll').evaluate("el=>el.scrollWidth>el.clientWidth&&getComputedStyle(el).overflowX==='auto'")
  grid.get_by_role('button',name='Sort by Passing yards',exact=True).tap()
  assert panel.locator('details').first.get_attribute('open') is not None and panel.get_by_role('list',name='Target-depth benchmarks and context').is_visible()
  book.get_by_label('Team game split').select_option('post')
  panel.get_by_text('QB comparison · Playoff finals',exact=True).tap()
  txt=panel.inner_text();assert '1 of 1 saved playoff game record qualified.' in txt and '8 targeted passes' in txt and fixture['postRating'] in txt,txt
  panel.get_by_text('Compare all three depth references',exact=True).tap()
  assert panel.get_by_role('list',name='Target-depth benchmarks and context').get_by_role('listitem').first.locator('dd').all_text_contents()==['2.80 s','25.0%','12.0 yd','—']
  assert dlg.locator('#dashbody').evaluate('(e)=>e.scrollWidth<=e.clientWidth+2')
  assert save()==before and not err,err
  if os.getenv('QB_SPLIT_SCREENSHOTS'):
   panel.locator('summary').first.scroll_into_view_if_needed();p.screenshot(path=str(Path(os.environ['QB_SPLIT_SCREENSHOTS'])/f'{w}-{kind}-post.png'))
  print(json.dumps({'width':w,'mode':kind,'qualifiedRegular':2,'qualifiedPost':1,'regularRating':fixture['regularRating'],'postRating':fixture['postRating'],'readonly':True}),flush=True)
  c.close()
 b.close()
