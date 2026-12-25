import json,mimetypes,os,sys
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
repo=Path(__file__).resolve().parents[1]
base='https://pab55.github.io/Pocket-General-/'
s=(repo/'index.html').read_text();i=s.rindex('})();')
fixture=(repo/"scripts/franchise_reconciled_fixture.cjs").read_text().split("exports.validatorSource=")[0].replace("exports.completePlayerGame=", "const completePlayerGame=")
s=s[:i]+fixture+"""
window.seedQBDecision=(qualified)=>{
 const d=ensureRoster(makeCamp('dynasty',2,[],'BUF'));
 const a=rosterStarters(d,'QB')[0],b=d.roster.find(p=>p.pos==='QB'&&p.id!==a.id);
 a.name='Starter <QB>';b.name='Backup <QB>';
 const grade=(p,attempts,catches,yards)=>({id:p.id,name:p.name,pos:'QB',stats:{attempts,catches,yards}});
 d.week=4;
 d.results=[1,2,3].map((week)=>({week,opponent:'MIA',points:21,opp:14,playerLog:{
   startSnap:week===3||!qualified&&week===2?2:0,trackedSnaps:25,lines:week===3?[grade(a,33,33,900),grade(b,33,33,900)]:[grade(a,10,6,80),grade(b,8,5,64)]
 }})).map(g=>completePlayerGame(g));
 campaigns.dynasty=d;campaigns.career=ensureRoster(makeCamp('career',5,[],'CHI'));persist(CAMPKEY,campaigns);
};
window.recordQBFollowUpAudit=()=>{
 const d=campaigns.dynasty,a=rosterStarters(d,'QB')[0];
 d.results.push(...[4,5].map(week=>({week,opponent:'NYJ',points:24,opp:14,playerLog:{
   startSnap:0,trackedSnaps:25,lines:[{id:a.id,name:a.name,pos:'QB',stats:{attempts:18,catches:12,yards:week===4?155:299}}]
 }})).map(g=>completePlayerGame(g)));
 persist(CAMPKEY,campaigns);
};
window.advanceQBHistoryAudit=()=>{
 const old=campaigns.dynasty;
 const archived=archiveFranchiseYear(old);
 const legacy={...archived,year:old.year-1,qbDepthHistory:archived.qbDepthHistory.map(({notBefore,...d})=>({...d,year:old.year-1}))};
 const next=makeCamp('dynasty',old.year+1,[legacy,archived],old.team);
 next.roster=old.roster;next.depth=old.depth.slice();
 campaigns.dynasty=next;persist(CAMPKEY,campaigns);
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
  p.evaluate('seedQBDecision(true)')
  old=json.loads(save())
  def open_hub():
   p.locator('#navseason').tap()
   d=p.get_by_role('dialog')
   d.get_by_role('button',name='OPEN DYNASTY HUB').tap()
   return d
  dlg=open_hub();dlg.get_by_role('tab',name='Roster',exact=True).tap()
  row=dlg.locator('.rosterplayer').filter(has_text='Backup <QB>')
  row.locator(':scope > summary').tap()
  row.get_by_role('button',name='START PLAYER',exact=True).tap()
  change=json.loads(save())
  assert old['career']==change['career']
  assert old['dynasty']['results']==change['dynasty']['results']
  assert old['dynasty']['stats']==change['dynasty']['stats']
  assert change['dynasty']['qbDepthDecision']['former']=='Starter <QB>'
  assert change['dynasty']['qbDepthDecision']['name']=='Backup <QB>'
  dlg.get_by_role('tab',name='Roster',exact=True).tap()
  second=dlg.locator('.rosterplayer').filter(has_text='Starter <QB>')
  second.locator(':scope > summary').tap()
  second.get_by_role('button',name='START PLAYER',exact=True).tap()
  change2=json.loads(save())
  assert len(change2['dynasty']['qbDepthHistory'])==2
  assert change2['dynasty']['results']==old['dynasty']['results']
  assert change2['career']==old['career']
  dlg.get_by_role('tab',name='History',exact=True).tap()
  history=dlg.locator('#fp-history')
  history.get_by_text('QB depth chart history · 2',exact=True).tap()
  assert history.get_by_text('Starter <QB> replaced Backup <QB>',exact=True).is_visible()
  assert history.get_by_text('Backup <QB> replaced Starter <QB>',exact=True).is_visible()
  assert history.evaluate('(e)=>e.scrollWidth<=e.clientWidth+2')
  dlg.locator('#dashclose').tap()
  p.evaluate('recordQBFollowUpAudit()')
  p.evaluate('advanceQBHistoryAudit()')
  after=save()
  p.reload(wait_until='domcontentloaded')
  dlg=open_hub();dlg.get_by_role('tab',name='History',exact=True).tap()
  history=dlg.locator('#fp-history')
  prev=history.locator(':scope > details').filter(has_text='Year 2 · Archived')
  prev.locator(':scope > summary').tap()
  prev.get_by_text('QB depth chart history · 2',exact=True).tap()
  assert prev.get_by_text('Starter <QB> replaced Backup <QB>',exact=True).is_visible()
  assert prev.get_by_text('Backup <QB> replaced Starter <QB>',exact=True).is_visible()
  assert prev.get_by_text('Week 4 · NYJ · 12/18 for 155 pass yd',exact=True).is_visible()
  assert not prev.get_by_text('Week 5 · NYJ · 12/18 for 299 pass yd',exact=True).count()
  legacy=history.locator(':scope > details').filter(has_text='Year 1 · Archived')
  legacy.locator(':scope > summary').tap()
  legacy.get_by_text('QB depth chart history · 2',exact=True).tap()
  assert legacy.get_by_text('This save did not record when to start counting games after this move.',exact=True).count()==2
  assert not legacy.get_by_text('Week 4 · NYJ · 12/18 for 155 pass yd',exact=True).count()
  assert history.evaluate('(e)=>e.scrollWidth<=e.clientWidth+2')
  assert not history.locator(':scope > details').first.get_by_text('QB depth chart history · 2',exact=True).count()
  assert save()==after
  assert not err,err
  print(json.dumps({'engine':engine,'width':w,'unrelated_saves_and_stats_unchanged':True,'two_promotions_and_archived_reload':True,'eligible_follow_up_and_legacy_no_inference':True}),flush=True)
  ctx.close()
