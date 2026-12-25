"""Reproduce the old malformed-record leakage in a matched real UI fixture (old commit only)."""
import json,mimetypes,os,sys
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
root=Path(sys.argv[1]);base='https://pab55.github.io/Pocket-General-/'
source=(Path(__file__).parent/'franchise_recap_split_touch_audit.py').read_text()
hook=source.split('html=raw[:i]+"""',1)[1].split('"""+raw[i:]',1)[0]
raw=(root/'index.html').read_text();i=raw.rindex('})();');html=raw[:i]+hook+raw[i:]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--disable-gpu','--no-sandbox'])
 c=b.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,service_workers='block')
 def route(q):
  if not q.request.url.startswith(base):return q.abort()
  f=urlsplit(q.request.url[len(base):]).path or 'index.html'
  try:q.fulfill(body=html if f=='index.html' else (root/f).read_bytes(),content_type=mimetypes.guess_type(f)[0] or 'application/octet-stream')
  except OSError:q.abort()
 c.route('**/*',route);p=c.new_page();err=[];p.on('pageerror',lambda e:err.append(str(e)));p.goto(base,wait_until='domcontentloaded')
 fixture=p.evaluate('seedRecapSplitAudit','dynasty');assert fixture['reg']==2 and fixture['post']==1
 def save():return p.evaluate("localStorage.getItem('pg-campaign-v1')")
 before=save();p.locator('#navseason').tap();dlg=p.get_by_role('dialog');dlg.get_by_role('button',name='OPEN DYNASTY HUB').tap()
 dlg.get_by_role('tab',name='Team stats',exact=True).tap()
 calls=dlg.get_by_role('region',name='Called play efficiency');calls.locator('details').last.locator('summary').tap()
 assert 'WRONG CALL REG' in calls.inner_text() and 'WRONG CALL POST' in calls.inner_text() and 'BAD CALL' in calls.inner_text()
 dlg.get_by_role('tab',name='Recaps',exact=True).tap();recap=dlg.locator('#fp-recaps');txt=recap.inner_text()
 assert all(x in txt for x in ['WRONG ROUND REG','WRONG ROUND POST','DUPLICATE A','DUPLICATE B','BAD SCORE']),txt
 leg=recap.get_by_text('Week 2 · NYJ · W 24–17',exact=True);leg.tap()
 assert '123.45' in leg.locator('..').inner_text()
 dlg.get_by_role('tab',name='Players',exact=True).tap();book=dlg.locator('[data-stat-book]');book.get_by_label('Game split').select_option('regular')
 player=book.locator('[data-stat-player="'+fixture['qbId']+'"]');cells=player.locator('../..').locator('td').all_text_contents()
 assert '3032' in cells,cells
 player.tap();detail=book.locator('[data-stat-detail]');assert 'WRONG ROUND REG' in detail.inner_text()
 assert save()==before and not err
 print(json.dumps({'oldUILeakReproduced':True,'wrongSplitCalls':True,'invalidScoreCall':True,'duplicateRecaps':True,'legacyEPA':'123.45 displayed','rawPlayerRegularYards':3032,'readOnly':True}),flush=True)
 c.close();b.close()
