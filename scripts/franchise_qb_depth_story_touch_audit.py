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
window.seedQBDepthFinal=()=>{
 const d=campaigns.dynasty,p=d.roster.find(p=>p.id===d.qbDepthDecision.id);
 const game={week:4,opponent:'MIA',points:20,opp:14,playerLog:{startSnap:0,trackedSnaps:25,lines:[{id:p.id,name:p.name,pos:'QB',stats:{attempts:18,catches:11,yards:151}}]}};
 d.results.push(completePlayerGame(game));d.week=5;persist(CAMPKEY,campaigns);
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
  dlg.get_by_role('tab',name='Overview',exact=True).tap()
  dlg.get_by_text('Backup <QB> moves to QB1',exact=True).wait_for()
  assert dlg.locator('#dashbody').evaluate('(e)=>e.scrollWidth<=e.clientWidth+2')
  dlg.locator('#dashclose').tap()
  p.reload(wait_until='domcontentloaded')
  dlg=open_hub();dlg.get_by_role('tab',name='Overview',exact=True).tap()
  dlg.get_by_text('Backup <QB> moves to QB1',exact=True).wait_for()
  dlg.locator('#dashclose').tap()
  p.evaluate('seedQBDepthFinal()')
  complete=save()
  dlg=open_hub();dlg.get_by_role('tab',name='Overview',exact=True).tap()
  dlg.locator('#fp-overview').get_by_text('Backup <QB> after the QB change',exact=True).wait_for()
  dlg.get_by_text('First fully tracked passing line after the move:',exact=False).wait_for()
  assert '11/18 for 151 yd vs MIA (Week 4)' in dlg.inner_text()
  dlg.get_by_role('tab',name='Recaps',exact=True).tap()
  recap=dlg.locator('#fp-recaps')
  followup=recap.get_by_role('region',name='QB depth chart follow-up')
  assert followup.count()==1 and followup.is_visible()
  assert '11/18 for 151 yd' in followup.inner_text()
  assert 'Backup <QB> replaced Starter <QB>' in followup.inner_text()
  assert 'Week 4' in followup.locator('..').locator('summary').first.inner_text()
  assert recap.evaluate('(e)=>e.scrollWidth<=e.clientWidth+2')
  assert save()==complete
  assert not err,err
  print(json.dumps({'engine':engine,'width':w,'unrelated_saves_and_stats_unchanged':True,'promotion_reload_and_passing_line':True}),flush=True)
  ctx.close()
