import json,mimetypes,os,sys
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
repo=Path(__file__).resolve().parents[1]
base='https://pab55.github.io/Pocket-General-/'
s=(repo/'index.html').read_text();i=s.rindex('})();')
s=s[:i]+"""
window.seedQBDecision=(qualified)=>{
 const d=ensureRoster(makeCamp('dynasty',2,[],'BUF'));
 const a=rosterStarters(d,'QB')[0],b=d.roster.find(p=>p.pos==='QB'&&p.id!==a.id);
 a.name='Starter <QB>';b.name='Backup <QB>';
 const grade=(p,attempts,catches,yards)=>({id:p.id,name:p.name,pos:'QB',stats:{attempts,catches,yards}});
 d.week=4;
 d.results=[1,2,3].map((week)=>({week,opponent:'MIA',points:21,opp:14,playerLog:{
   startSnap:week===3||!qualified&&week===2?2:0,trackedSnaps:25,lines:week===3?[grade(a,33,33,900),grade(b,33,33,900)]:[grade(a,10,6,80),grade(b,8,5,64)]
 }}));
 campaigns.dynasty=d;campaigns.career=ensureRoster(makeCamp('career',5,[],'CHI'));persist(CAMPKEY,campaigns);
};
"""+s[i:]
engine=sys.argv[1]
with sync_playwright() as pw:
 b=pw.webkit.launch() if engine=='webkit' else pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--disable-gpu'])
 for w,h in ((320,658),(390,844)):
  ctx=b.new_context(viewport={'width':w,'height':h},is_mobile=True,has_touch=True,service_workers='block')
  def route(r):
   if not r.request.url.startswith(base):return r.abort()
   f=urlsplit(r.request.url[len(base):]).path or 'index.html'
   try:r.fulfill(status=200,body=s if f=='index.html' else (repo/f).read_bytes(),content_type=mimetypes.guess_type(f)[0] or 'application/octet-stream')
   except OSError:r.abort()
  ctx.route('**/*',route)
  p=ctx.new_page();err=[];p.on('pageerror',lambda e:err.append(str(e)))
  p.goto(base,wait_until='domcontentloaded')
  save=lambda:p.evaluate("localStorage.getItem('pg-campaign-v1')")
  for qualified in [True,False]:
   p.evaluate('v=>seedQBDecision(v)',qualified)
   old=save()
   p.locator('#navseason').tap();dlg=p.get_by_role('dialog');dlg.get_by_role('button',name='OPEN DYNASTY HUB').tap()
   dlg.get_by_role('tab',name='Overview',exact=True).tap()
   btn=dlg.get_by_text('Compare your quarterbacks',exact=True)
   if qualified:
    btn.tap()
    t=dlg.get_by_role('table',name='Quarterback decision · recorded games')
    rows=t.get_by_role('row').all_text_contents()
    for term in ['Starter <QB>','Backup <QB>','QB1','12/20','10/16','60.0%','62.5%']:
     assert any(term in r for r in rows), (term,rows)
    assert '900' not in ' '.join(rows),rows
    dlg.get_by_role('button',name='Review roster and depth chart').tap()
    assert dlg.get_by_role('tab',name='Roster',exact=True).get_attribute('aria-selected')=='true'
   else: assert not btn.count()
   assert save()==old
   assert dlg.locator('#dashbody').evaluate('(e)=>e.scrollWidth<=e.clientWidth+2')
   dlg.locator('#dashclose').tap()
  assert not err,err
  print(json.dumps({'engine':engine,'width':w,'save_unchanged':True,'cutoff_and_roster_handoff':True}),flush=True)
  ctx.close()
