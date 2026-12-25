"""Check actual physical opponent passing totals in the league passing stat book."""
import json,mimetypes,os
from datetime import datetime,timezone
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1];base='https://pab55.github.io/Pocket-General-/'
source=(root/'index.html').read_text();pos=source.rindex('})();')
source=source[:pos]+"""
window.prepareTackleAudit=async()=>{
 await loadCalibration();await requestRosters();persist('pg-physics-opponent-v1',{enabled:true});
 const c=ensureRoster(makeCamp('dynasty',1,[],'BUF'));campaigns.dynasty=c;campaigns.career=ensureRoster(makeCamp('career',1,[],'CHI'));
 beginCampaign('dynasty');c.coachRole='both';c.quarter=4;c.seconds=180;c.points=14;c.defPoints=17;c.next={spot:35,down:4,need:40,n:0,seconds:180};c.pending=false;
 const run=async input=>{const worker=new Worker('./engine/simulation-worker.js?v='+SIMULATION_WORKER_VERSION);try{return await new Promise((resolve,reject)=>{const t=setTimeout(()=>reject(Error('worker timeout')),12000);worker.onmessage=e=>{clearTimeout(t);if(e.data.ok)resolve(e.data.result);else reject(Error('worker rejected'));};worker.onerror=reject;worker.postMessage({id:1,input,job:{kind:'opponent-drive'}});});}finally{worker.terminate();}};
 const saved=localStorage.getItem('pg-campaign-v1');
 let found=null;for(const i of [87,...Array.from({length:180},(_,j)=>j).filter(j=>j!==87)]){
  const probe=structuredClone(c),seed=hash32(c.year+':'+c.week+':'+i),sentinel={};let input=null;
  const ev={i:-1,result:'PUNT',gain:0,score:0,end:4,deadReason:'PUNT · POSSESSION CHANGE',opponentResolver:(club,spot,key,available)=>{input=opponentPhysicsInput(club,spot,key,available,true);throw sentinel;}};
  try{transitionGame(probe,ev,{spot:35,down:4,need:40},true,seed);}catch(e){if(e!==sentinel)throw e;}
  input.recordInterceptionCredit=true;input.recordTackleCredit=true;input.recordRushingCredit=true;input.recordPassingCredit=true;const result=await run(input);
  if(!validOpponentPhysics(result,input))throw Error('invalid worker drive');
  const credited=verifyOpponentPassing(verifyOpponentRushing(verifyOpponentTackles(verifyOpponentInterceptions(result,input),input),input),input).playLog.filter(x=>x.verifiedTackle?.terminal&&x.verifiedTackle.players.length);
  if(credited.length){found={i,credited,plays:result.playLog,identity:input.defensiveTraits};break;}
 }
 if(!found)throw Error('no credited terminal tackle in candidate seeds');
 if(saved!==localStorage.getItem('pg-campaign-v1'))throw Error('preview mutated save');
 c.next.n=found.i;restoreCampaign();settlePreShift();preShift=null;return found;
};
window.finishTackleAudit=()=>{camp.quarter=4;camp.seconds=1;camp.defPoints=camp.points+3;camp.next.down=4;camp.next.seconds=1;restoreCampaign();settlePreShift();preShift=null;};
window.tackleAudit=()=>({phase,record:record&&{result:record.result,clock:record.clockDetail,fallback:record.opponentPhysicsFallbackReason},club:camp&&{pending:camp.pending,opponentSnaps:camp.opponentSnaps,defenseBox:camp.opponentDefenseBox,game:camp.results.at(-1)},career:structuredClone(campaigns.career)});
"""+source[pos:]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--disable-gpu','--no-sandbox'])
 for w,h in [(320,658),(390,844)]:
  c=b.new_context(viewport={'width':w,'height':h},is_mobile=True,has_touch=True,service_workers='block')
  def route(r):
   if not r.request.url.startswith(base):return r.abort()
   path=urlsplit(r.request.url[len(base):]).path or 'index.html'
   if path.startswith('data/scenarios/'):return r.abort()
   try:r.fulfill(status=200,body=source if path=='index.html' else (root/path).read_bytes(),content_type=mimetypes.guess_type(path)[0] or 'application/octet-stream')
   except OSError:r.abort()
  c.route('**/*',route);p=c.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
  p.clock.set_fixed_time(datetime(2026,12,23,20,tzinfo=timezone.utc));p.goto(base,wait_until='domcontentloaded');p.wait_for_timeout(1000)
  expected=p.evaluate('prepareTackleAudit()');before=p.evaluate('tackleAudit()');print('pre',w,expected['i'],expected['credited'],flush=True)
  p.get_by_role('button',name='PUNT',exact=True).tap();p.wait_for_function("tackleAudit().phase==='post'&&!!tackleAudit().record?.clock",timeout=30000)
  post=p.evaluate('tackleAudit()');clock=post['record']['clock'];assert clock['opponentSource']=='physics',post
  actual=[x for x in clock['opponentPlayLog'] if x.get('verifiedTackle') and x['verifiedTackle']['terminal'] and x['verifiedTackle']['players']];assert actual==expected['credited'],(actual,expected)
  box=post['club']['defenseBox'];assert sum(x['run']+x['receive'] for x in box['tackleContacts']['players'])==sum(len(x['verifiedTackle']['players']) for x in actual)
  assert box['tackleContacts']['unattributed']+len(actual)==box['tackleContacts']['events'];assert box['tackleContacts']['checked']==box['box']['snaps']
  if not post['club']['pending']:
   p.evaluate('finishTackleAudit()');p.get_by_role('button',name='PUNT',exact=True).tap();p.wait_for_function("tackleAudit().phase==='post'&&tackleAudit().club.pending",timeout=30000)
  post=p.evaluate('tackleAudit()');game=post['club']['game'];credit=game['opponentDefense']['tackleContacts'];assert credit==box['tackleContacts'],post
  save=p.evaluate("localStorage.getItem('pg-campaign-v1')");p.reload(wait_until='domcontentloaded');assert p.evaluate("localStorage.getItem('pg-campaign-v1')")==save
  p.locator('#navseason').tap();d=p.get_by_role('dialog');d.get_by_role('button',name='OPEN DYNASTY HUB').tap();d.get_by_role('tab',name='Team stats').tap()
  section=d.get_by_role('region',name='Recorded terminal tackle contacts');assert section.is_visible()
  assert section.get_by_text(f"{box['tackleContacts']['checked']} / {box['box']['snaps']} recorded physical snaps checked",exact=False).is_visible()
  for row in credit['players']:assert section.get_by_role('row').filter(has_text=row['name']).is_visible()
  d.get_by_role('tab',name='Leaders').tap()
  passing=d.locator('[data-league-leader-book]')
  physical=game['opponentDefense']['box']
  assert physical['snaps']==game['opponentSnaps'],game
  row=passing.get_by_role('row').filter(has=p.get_by_role('rowheader',name=game['opponent'],exact=False))
  assert row.count()==1,(game,passing.inner_text())
  assert row.get_by_text('TEAM TOTAL · 1 recorded / 0 modeled').is_visible(),row.inner_text()
  expect=[str(1),str(physical['passAttempts']),str(physical['completions']),str(physical['passYards']),str(physical['passTD']),str(physical['interceptions'])]
  assert row.locator('td').all_text_contents()[:6]==expect,(row.inner_text(),expect)
  assert row.locator('td').all_text_contents()[-1]==str(physical['sacks'])
  assert row.locator('td').all_text_contents()[6:8]==['—','—'],row.inner_text() # fewer than ten pass attempts
  passing.get_by_role('button',name='Sort by Passing yards',exact=True).tap()
  assert passing.locator('[aria-sort=ascending]').count()==1
  assert passing.get_by_role('row').filter(has=p.get_by_role('rowheader',name=game['opponent'],exact=False)).get_by_text('TEAM TOTAL · 1 recorded / 0 modeled').is_visible()
  assert d.locator('#dashbody').evaluate('(e)=>e.scrollWidth<=e.clientWidth+2')
  assert p.evaluate("localStorage.getItem('pg-campaign-v1')")==save and before['career']==post['career'] and not errors,errors
  print(json.dumps({'width':w,'actualPunt':True,'opponent':game['opponent'],'physical':physical,'expectedCells':expect,'finalReloaded':True,'saveReadOnly':True}),flush=True);c.close()
 b.close()
