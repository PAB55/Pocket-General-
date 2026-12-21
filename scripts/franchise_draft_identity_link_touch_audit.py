"""Verify a draft link follows recorded ID, not the displayed prospect name."""
import json, mimetypes, os
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[1]
base='https://pab55.github.io/Pocket-General-/'
s=(root/'index.html').read_text();i=s.rindex('})();')
s=s[:i]+"""
window.seedDraftIdentityLinks=()=>{
 const saveDraft=[
  {id:'qb-old-1',name:'Twin <QB>',pos:'QB',round:1,slot:2},
  {id:'qb-old-2',name:'Twin <QB>',pos:'QB',round:2,slot:2},
  {id:'qb-no-log',name:'Twin <QB>',pos:'QB',round:3,slot:2},
  {id:'qb-partial',name:'Partial Only',pos:'QB',round:4,slot:2}
 ];
 const box=(week,lines,startSnap=0)=>({week,points:20,opp:17,opponent:'MIA',playerLog:{trackedSnaps:18,startSnap,lines}});
 const line=(id,yards)=>({id,name:'Twin <QB>',pos:'QB',stats:{attempts:6,catches:4,yards}});
 const archive=[{year:1,record:'8-9-0',draftClass:{team:'BUF',picks:saveDraft}},
 {year:2,record:'9-8-0',results:[box(1,[line('qb-old-1',91),line('qb-old-2',55)]),box(2,[line('qb-partial',999)],4)],
  postResults:[box(19,[line('qb-old-2',117)])]}];
 campaigns.dynasty=makeCamp('dynasty',3,archive,'BUF');campaigns.career=makeCamp('career',4,[],'CHI');
 persist(CAMPKEY,campaigns);
};
"""+s[i:]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--disable-gpu'])
 for w,h in [(320,658),(390,844)]:
  c=b.new_context(viewport={'width':w,'height':h},is_mobile=True,has_touch=True,service_workers='block')
  def route(r):
   if not r.request.url.startswith(base):return r.abort()
   f=urlsplit(r.request.url[len(base):]).path or 'index.html'
   try:r.fulfill(status=200,body=s if f=='index.html' else (root/f).read_bytes(),
      content_type=mimetypes.guess_type(f)[0] or 'application/octet-stream')
   except OSError:r.abort()
  c.route('**/*',route);p=c.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
  p.goto(base,wait_until='domcontentloaded');p.evaluate('seedDraftIdentityLinks()')
  save=lambda:p.evaluate("localStorage.getItem('pg-campaign-v1')")
  before=save()
  p.locator('#navseason').tap();d=p.get_by_role('dialog');d.get_by_role('button',name='OPEN DYNASTY HUB').tap();d.get_by_role('tab',name='History').tap()
  history=d.locator('#fp-history');year=history.locator(':scope > details').filter(has_text='Year 1 · Archived')
  year.locator(':scope > summary').tap();year.get_by_text('Draft class · 4 recorded picks',exact=True).tap()
  draft=year.locator('[aria-label="Archived draft class"]')
  rows=draft.locator('.scoreline');assert rows.count()==4
  assert [rows.nth(k).get_by_role('button',name='View saved stats').count() for k in range(4)]==[1,1,0,0]
  pick=history.get_by_role('combobox',name='Player across seasons')
  stats=history.locator('[data-player-season-results]')
  rows.nth(0).get_by_role('button',name='View saved stats').tap()
  assert pick.input_value()=='qb-old-1' and pick.is_visible() and pick.evaluate('(e)=>e===document.activeElement')
  assert stats.get_by_text('91 pass yd',exact=False).is_visible()
  assert not stats.get_by_text('55 pass yd',exact=False).count()
  rows.nth(1).get_by_role('button',name='View saved stats').tap()
  assert pick.input_value()=='qb-old-2' and stats.get_by_text('55 pass yd',exact=False).is_visible()
  assert stats.get_by_text('117 pass yd',exact=False).is_visible()
  assert not stats.get_by_text('91 pass yd',exact=False).count()
  assert not stats.get_by_text('999 pass yd',exact=False).count()
  assert history.evaluate('(e)=>e.scrollWidth<=e.clientWidth+2') and before==save() and not errors,errors
  print(json.dumps(dict(width=w,sameNameStableId=True,missingAndPartialHaveNoLink=True,regularPlayoffsPreserved=True,saveUnchanged=True)),flush=True)
  c.close()
 b.close()
