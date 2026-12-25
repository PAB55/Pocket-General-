"""Qualify real draft selections, Start New Season, and saved class reload at two widths."""
import json,mimetypes,os
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1];base='https://pab55.github.io/Pocket-General-/'
s=(root/'index.html').read_text();i=s.rindex('})();')
s=s[:i]+"""
window.seedDraftArchive=()=>{
 const d=makeCamp('dynasty',2,[{year:1,record:'8-9-0',stats:{...blankStats(),passYds:222}}],'BUF');
 ensureRoster(d);ensureFranchiseEconomy(d);ensureCPUFranchises(d);
 d.week=22;d.regularComplete=d.complete=d.pending=true;d.coachRole='both';
 d.results=[{week:1,opponent:'MIA',points:27,opp:19,stats:blankStats()}];
 d.postResults=[{week:22,opponent:'DET',points:31,opp:24,stats:blankStats()}];
 d.postseason={...newPlayoffs(d),champion:'BUF',finished:true,match:null};
 campaigns.dynasty=d;campaigns.career=makeCamp('career',3,[],'CHI');
 persist(CAMPKEY,campaigns);persist('pg-mode-v1',{mode:'dynasty'});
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
  p.goto(base,wait_until='domcontentloaded');p.evaluate('seedDraftArchive()');p.reload(wait_until='domcontentloaded')
  save=lambda:p.evaluate("JSON.parse(localStorage.getItem('pg-campaign-v1'))")
  db=save();legacy=db['dynasty']['prior'][0]
  p.get_by_role('button',name='OFFSEASON DRAFT',exact=True).tap()
  d=p.get_by_role('dialog');d.get_by_role('tab',name='Front office').tap()
  desk=d.locator('#fp-frontoffice')
  desk.get_by_role('button',name='START LEAGUE DRAFT',exact=True).tap()
  for idx in range(1,8):
   desk.get_by_role('button',name='DRAFT',exact=True).first.tap()
   assert len(save()['dynasty']['draft']['picks'])==idx
  old=save()['dynasty']['draft']
  assert old['complete'] and len(old['leaguePicks'])==224
  expected=[{k:r[k] for k in ['id','name','pos','round','slot']} for r in old['leaguePicks'] if r['id'] in old['picks']]
  assert [r['id'] for r in expected]==old['picks']
  d.locator('#dashclose').tap()
  p.get_by_role('button',name='START NEW SEASON',exact=True).tap(timeout=20000)
  p.get_by_role('button',name='SNAP BALL',exact=True).wait_for(timeout=20000)
  archived=save();y=archived['dynasty']['prior'][-1]
  assert archived['dynasty']['year']==3 and not archived['dynasty'].get('draft')
  assert archived['dynasty']['sourceSeason']=='2026'
  next=archived['dynasty']['next'];assert next['kickoffStart']['stage']=='opening' and next['spot']==next['kickoffStart']['receivingSpot']
  assert 'Modeled opening kickoff' in p.locator('#vmsg').inner_text()
  assert y['year']==2 and y['draftClass']==dict(team='BUF',picks=expected)
  assert archived['dynasty']['prior'][0]==legacy and archived['career']==db['career']
  p.reload(wait_until='domcontentloaded');p.locator('#navseason').tap()
  if d.get_by_role('button',name='OPEN DYNASTY HUB').is_visible():
   d.get_by_role('button',name='OPEN DYNASTY HUB').tap()
  d.get_by_role('tab',name='History').tap()
  hist=d.locator('#fp-history');season=hist.locator(':scope > details').filter(has_text='Year 2 · Archived')
  season.locator(':scope > summary').tap();season.get_by_text('Draft class · 7 recorded picks',exact=True).tap()
  box=season.locator('[aria-label="Archived draft class"]')
  assert box.locator('.scoreline').count()==7
  for z in expected:
   slot='Round '+str(z['round'])+' · Pick '+str(z['slot'])
   assert box.locator('.scoreline').filter(has_text=z['name']).get_by_text(slot,exact=True).is_visible()
  assert hist.locator(':scope > details').filter(has_text='Year 1 · Archived').locator('[aria-label="Archived draft class"]').count()==0
  assert hist.evaluate('(el)=>el.scrollWidth<=el.clientWidth+2') and save()==archived and not errors,errors
  print(json.dumps(dict(width=w,realDraftTaps=7,leagueSelections=224,archivedUserOnly=True,actualRollover=True,openingKickoff=next['kickoffStart'],reloadReadOnly=True,legacyUntouched=True)),flush=True)
  c.close()
 b.close()
