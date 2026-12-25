import json,mimetypes,os
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
repo=Path(os.environ.get('PG_FRANCHISE_SRC','.')).resolve();url='https://pab55.github.io/Pocket-General-/'
s=(repo/'index.html').read_text();i=s.rindex('})();')
s=s[:i]+"""
window.contractOutlookState=()=>franchiseContractOutlook(campaigns.dynasty);
window.fhInspect=()=>({mode,phase,statsKey:CAMPKEY,hasDynasty:!!campaigns.dynasty,hasCareer:!!campaigns.career,stats:camp?.stats});
window.fhFixture=()=>{
 const c=campaigns.dynasty,q=rosterStarters(c,'QB')[0],r=rosterReceivers(c)[0];
 const line={...blankStats(),snaps:19,completions:7,attempts:11,passYds:136,td:2,picks:1,epaCount:11,epaSum:3.4};
 Object.assign(q.stats,{snaps:11,catches:7,attempts:11,yards:136,td:2,picks:1,sacks:2});
 Object.assign(r.stats,{snaps:11,targets:4,catches:3,yards:67,td:1});
 c.results=[{week:1,opponent:opponent(c),points:20,opp:17,stats:line}];c.week=2;Object.assign(c.stats,line);
 saveCamp();
 return {q:q.name,r:r.name};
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
  d.get_by_role('tab',name='Front office').tap()
  assert d.get_by_text('FRONT OFFICE · MODELED ECONOMY',exact=True).is_visible()
  book=d.get_by_role('region',name='Contract outlook');table=book.get_by_role('table',name='Five-year signed contract outlook')
  assert table.is_visible() and table.get_by_role('row').count()==6
  model=p.evaluate('contractOutlookState()');assert model and len(model['years'])==5
  first=table.get_by_role('row').nth(1);expected=model['years'][0]
  assert first.get_by_role('cell',name='$%.2fM'%(expected['committed']/100),exact=True).count()>=1
  assert first.get_by_role('cell',name='$%.2fM'%(expected['room']/100),exact=True).count()>=1
  assert book.get_by_text('Expiring after this season · '+str(len(model['expiring'])),exact=True).is_visible()
  assert book.locator('.pg-stat-scroll').first.evaluate('e=>e.scrollWidth>e.clientWidth')
  book.locator('.pg-stat-scroll').first.evaluate('e=>e.scrollLeft=e.scrollWidth')
  assert book.locator('.pg-stat-scroll').first.evaluate('e=>e.scrollLeft>0')
  assert get()==prior, 'viewing tabs mutated save'
  assert p.evaluate("(()=>{const a=document.querySelector('#dashbody');return a.scrollWidth<=a.clientWidth+2})()")
  d.get_by_role('button',name='RESUME DYNASTY',exact=True).tap()
  p.wait_for_function("fhInspect().phase==='pre'")
  assert p.locator('#vactions').get_by_role('button',name='SNAP BALL',exact=True).is_visible()
  p.locator("#vactions").get_by_role("button",name="SNAP BALL",exact=True).tap()
  p.wait_for_function("fhInspect().phase!=='pre'")
  assert not errors,errors
  print(json.dumps({'width':w,'height':h,'contractOutlook':True,'savedStateUnchanged':True,'resume':True}),flush=True)
  c.close()
 b.close()
