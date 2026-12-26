"""Real responsive History controls with isolated multi-year receipt fixtures."""
import json,mimetypes,os
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1];base='https://pab55.github.io/Pocket-General-/'
raw=(root/'index.html').read_text();i=raw.rindex('})();')
html=raw[:i]+"""
window.seedDefenseCareerSplitAudit=async kind=>{
 await loadCalibration();await requestRosters();
 const c=ensureRoster(makeCamp(kind,3,[],'BUF'));ensureFranchiseEconomy(c);ensureCPUFranchises(c);
 const A={id:'audit-def-a',name:'A <Defender>',pos:'CB'},B={id:'audit-def-b',name:'A <Defender>',pos:'S'},X={id:'retired-def',name:'Retired Edge',pos:'EDGE'};
 const pick=(p,direct,deflected)=>({...p,direct,deflected}),tackle=(p,run,receive)=>({...p,run,receive});
 const game=(week,total,picks,contacts,opts={})=>{
  const b={...blankFranchiseDefenseBox(),snaps:8,passAttempts:4,completions:2,passYards:20,interceptions:total,sacks:2,sackYards:-12,rushAttempts:2,rushYards:6,thirdAttempts:2,thirdConversions:1};
  const g={week,points:24,opp:17,opponent:c.schedule?.[week-1]?.find(f=>f.includes(c.team))?.find(t=>t!==c.team)||'MIA',stats:blankStats(),opponentSnaps:12,opponentDefense:{schema:1,opponentSnaps:12,box:b}};
  if(picks&&week!==3)g.opponentDefense.sackCredits={schema:1,unattributed:0,players:[{...B,sacks:2}]};
  if(picks)g.opponentDefense.interceptions={schema:1,unattributed:total-picks.reduce((n,p)=>n+p.direct+p.deflected,0),players:picks};
  if(contacts)g.opponentDefense.tackleContacts={schema:1,checked:5,events:3,unattributed:1,involvements:contacts.reduce((n,p)=>n+p.run+p.receive,0),players:contacts};
  return {...g,...opts};
 };
 const old=game(2,2,[pick(A,2,0)],[tackle(A,1,0),tackle(X,1,1)]);
 c.prior=[{year:1,results:[old]},{year:1,results:[old]},{year:2,results:[old],postResults:[game(20,1,[pick(B,0,1)],[tackle(B,1,1)])]}];
 c.results=[game(1,2,[pick(A,1,0),pick(B,0,1)],[tackle(A,1,1),tackle(B,0,1)]),game(2,1,null,null),game(3,1,[pick(X,1,0)],[tackle({...X,name:'conflicting identity'},1,1)]),game(4,1,[pick(A,1,0)],[tackle(A,1,1)]),game(4,1,[pick(A,1,0)],[tackle(A,1,1)]),game(5,1,[pick(A,1,0)],[tackle(A,1,1)],{points:999}),game(19,1,[pick(A,1,0)],[tackle(A,1,1)])];
 c.postResults=[game(19,1,[pick(A,0,1)],[tackle(A,0,1),tackle(B,1,0)]),game(3,1,[pick(A,1,0)],[tackle(A,1,1)])];
 c.week=20;c.pending=false;
 campaigns[kind]=c;persist(CAMPKEY,campaigns);
 return {aid:A.id,bid:B.id,xid:X.id};
};
"""+raw[i:]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--disable-gpu','--no-sandbox'])
 for w,kind in [(320,'season'),(390,'dynasty'),(390,'career')]:
  ctx=b.new_context(viewport={'width':w,'height':844 if w==390 else 658},is_mobile=True,has_touch=True,service_workers='block')
  def route(q):
   if not q.request.url.startswith(base):return q.abort()
   f=urlsplit(q.request.url[len(base):]).path or 'index.html'
   try:q.fulfill(body=html if f=='index.html' else (root/f).read_bytes(),content_type=mimetypes.guess_type(f)[0] or 'application/octet-stream')
   except OSError:q.abort()
  ctx.route('**/*',route);p=ctx.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.goto(base,wait_until='domcontentloaded')
  fixture=p.evaluate('seedDefenseCareerSplitAudit',kind)
  save=lambda:p.evaluate("localStorage.getItem('pg-campaign-v1')");before=save()
  p.locator('#navcareer' if kind=='career' else '#navseason').tap();dlg=p.get_by_role('dialog')
  if kind=='dynasty':dlg.get_by_role('button',name='OPEN DYNASTY HUB').tap()
  dlg.get_by_role('tab',name='Team stats').tap()
  sacks=dlg.get_by_role('region',name='Recorded player sacks')
  assert sacks.nth(0).get_by_text('2 / 6 physical sacks attributed',exact=False).is_visible()
  assert sacks.nth(0).get_by_role('row').filter(has_text='A <Defender>').locator('td').all_text_contents()==['2']
  dlg.get_by_text('Playoffs · 1 of 1 finals with recorded physical snaps',exact=True).tap()
  assert sacks.nth(1).get_by_text('2 / 2 physical sacks attributed',exact=False).is_visible()
  dlg.get_by_role('tab',name='History').tap()
  career=dlg.get_by_role('region',name='Recorded defensive career');career.get_by_text('Saved defensive credits across years',exact=True).tap()
  pick=career.get_by_label('Defensive player across seasons')
  assert 'A <Defender> · CB · audit-def-a' in pick.locator('option').all_text_contents()
  assert 'A <Defender> · S · audit-def-b' in pick.locator('option').all_text_contents()
  assert '2 duplicate archived season rows excluded.' in career.inner_text()
  assert '4 of 4 valid finals contain physical snaps (32 snaps)' in career.inner_text()
  assert '4 / 6 interceptions attributed, 2 unattributed.' in career.inner_text()
  assert '2 ambiguous identity credits withheld' in career.inner_text()
  assert '4 / 8 sacks attributed, 4 unattributed.' in career.inner_text()
  assert '4 / 4 sacks attributed, 0 unattributed.' in career.inner_text()
  def row(group,label):
   return career.get_by_role('region',name=group+' defensive career ledger').get_by_role('row').filter(has_text=label).locator('td').all_text_contents()
  leaders=career.get_by_role('region',name='Regular season defensive career leaders')
  assert leaders.locator('[data-defense-career-player]').evaluate_all('(es)=>es.map(e=>e.dataset.defenseCareerPlayer)')==[fixture['aid'],fixture['bid'],fixture['xid']]
  career.get_by_label('Defensive career sort').select_option('sacks')
  assert leaders.locator('[data-defense-career-player]').evaluate_all('(es)=>es.map(e=>e.dataset.defenseCareerPlayer)')[0]==fixture['bid']
  career.get_by_label('Defensive career sort').select_option('contacts')
  assert leaders.locator('[data-defense-career-player]').evaluate_all('(es)=>es.map(e=>e.dataset.defenseCareerPlayer)')==[fixture['aid'],fixture['xid'],fixture['bid']]
  career.get_by_label('Defensive career split').select_option('playoffs')
  playoffLeaders=career.get_by_role('region',name='Playoffs defensive career leaders')
  assert playoffLeaders.locator('[data-defense-career-player]').evaluate_all('(es)=>es.map(e=>e.dataset.defenseCareerPlayer)')==[fixture['bid'],fixture['aid']]
  playoffLeaders.locator('[data-defense-career-player="'+fixture['aid']+'"]').tap()
  assert pick.input_value()==fixture['aid']
  assert row('Regular season','Year 3 · Current')==['3/3','1','1','1','0','—','2','1','1']
  assert row('Regular season','Year 2 · Archived')==['1/1','1','2','2','0','—','1','1','0']
  assert row('Regular season','Recorded total')==['4/4','2','3','3','0','—','3','2','1']
  assert row('Playoffs','Recorded total')==['2/2','1','1','0','1','—','1','0','1']
  pick.select_option(fixture['bid'])
  assert row('Regular season','Recorded total')==['4/4','2','1','0','1','4','1','0','1']
  assert row('Playoffs','Recorded total')==['2/2','2','1','0','1','4','3','2','1']
  pick.select_option(fixture['xid'])
  assert row('Regular season','Recorded total')==['4/4','1','—','—','—','—','2','1','1']
  assert row('Regular season','Year 3 · Current')==['3/3','—','—','—','—','—','—','—','—']
  assert row('Playoffs','Recorded total')==['2/2','—','—','—','—','—','—','—','—']
  assert dlg.locator('#dashbody').evaluate('(e)=>e.scrollWidth<=e.clientWidth+2')
  assert save()==before and not errors,errors
  print(json.dumps({'width':w,'kind':kind,'splitAndArchive':True,'threePlayerSelections':True,'sortableLeaders':True,'unknownNotZero':True,'ambiguousExcluded':True,'saveUnchanged':True,'errors':errors}),flush=True)
  ctx.close()
 b.close()
