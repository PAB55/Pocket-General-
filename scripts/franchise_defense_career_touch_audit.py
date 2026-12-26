"""Actual physical opponent receipt, current defensive career and archived rollover UI."""
import json,mimetypes,os
from datetime import datetime,timezone
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1];base='https://pab55.github.io/Pocket-General-/'
source=(root/'index.html').read_text();pos=source.rindex('})();')
source=source[:pos]+"""
window.prepareIntAudit=async()=>{
 await loadCalibration();await requestRosters();persist('pg-physics-opponent-v1',{enabled:true});
 const c=ensureRoster(makeCamp('dynasty',1,[],'BUF'));campaigns.dynasty=c;campaigns.career=ensureRoster(makeCamp('career',1,[],'CHI'));
 beginCampaign('dynasty');c.coachRole='both';c.quarter=4;c.seconds=180;c.points=14;c.defPoints=17;c.next={spot:35,down:4,need:40,n:0,seconds:180};c.pending=false;
 const run=async input=>{const worker=new Worker('./engine/simulation-worker.js?v='+SIMULATION_WORKER_VERSION);try{return await new Promise((resolve,reject)=>{const t=setTimeout(()=>reject(Error('worker timeout')),12000);worker.onmessage=e=>{clearTimeout(t);if(e.data.ok)resolve(e.data.result);else reject(Error('worker rejected'));};worker.onerror=reject;worker.postMessage({id:1,input,job:{kind:'opponent-drive'}});});}finally{worker.terminate();}};
 const saved=localStorage.getItem('pg-campaign-v1');
 let found=null;for(const i of [118,87,...Array.from({length:180},(_,j)=>j).filter(j=>j!==87)]){
  c.next.n=i;restoreCampaign();settlePreShift();preShift=null;const probe=structuredClone(c),seed=campaignSnapSeed(),sentinel={};let input=null;
  const ev={i:-1,result:'PUNT',gain:0,score:0,end:4,punt:samplePuntPlacement(s[3],noise(7722)),deadReason:'PUNT · POSSESSION CHANGE',opponentResolver:(club,spot,key,available)=>{input=opponentPhysicsInput(club,spot,key,available,true);throw sentinel;}};
  try{transitionGame(probe,ev,{spot:35,down:4,need:40},true,seed);}catch(e){if(e!==sentinel)throw e;}
  input.recordInterceptionCredit=true;input.recordDeflectionCredit=true;input.recordSackCredit=true;input.recordTackleCredit=true;input.recordRushingCredit=true;input.recordPassingCredit=true;const result=await run(input);
  if(!validOpponentPhysics(result,input))throw Error('invalid worker drive');
  const credited=verifyOpponentSacks(verifyOpponentPassing(verifyOpponentRushing(verifyOpponentTackles(verifyOpponentDeflections(verifyOpponentInterceptions(result,input),input),input),input),input),input).playLog.filter(x=>x.verifiedInterception);
  if(credited.length){found={i,credited,plays:result.playLog,identity:input.defensiveTraits};break;}
 }
 if(!found)throw Error('no credited interception in candidate seeds');
 if(saved!==localStorage.getItem('pg-campaign-v1'))throw Error('preview mutated save');
 c.next.n=found.i;restoreCampaign();settlePreShift();preShift=null;return found;
};
window.finishIntAudit=()=>{camp.quarter=4;camp.seconds=1;camp.defPoints=camp.points+3;camp.next.down=4;camp.next.seconds=1;restoreCampaign();settlePreShift();preShift=null;};
window.finishDefenseCareerTestSeason=()=>{
 const d=campaigns.dynasty;
 // Test-only season boundary; retain the actual finalized game and credits byte for byte.
 d.week=22;d.complete=d.regularComplete=d.pending=true;
 d.postseason={champion:'BUF',finished:true};d.draft={complete:true,picks:[],round:7,rounds:7,leaguePicks:[]};
 persist(CAMPKEY,campaigns);persist('pg-mode-v1',{mode:'dynasty'});
 return d.results[0];
};
window.intAudit=()=>({phase,record:record&&{result:record.result,clock:record.clockDetail,fallback:record.opponentPhysicsFallbackReason},club:camp&&{pending:camp.pending,opponentSnaps:camp.opponentSnaps,defenseBox:camp.opponentDefenseBox,game:camp.results.at(-1)},career:structuredClone(campaigns.career)});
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
  expected=p.evaluate('prepareIntAudit()');before=p.evaluate('intAudit()');print('pre',w,expected['i'],expected['credited'],flush=True)
  p.get_by_role('button',name='PUNT',exact=True).tap();p.wait_for_function("intAudit().phase==='post'&&!!intAudit().record?.clock",timeout=30000)
  post=p.evaluate('intAudit()');clock=post['record']['clock'];assert clock['opponentSource']=='physics',post
  actual=[x for x in clock['opponentPlayLog'] if x.get('verifiedInterception')];assert actual==expected['credited'],(actual,expected)
  box=post['club']['defenseBox'];assert sum(x['direct']+x['deflected'] for x in box['interceptions']['players'])==len(actual)
  assert box['interceptions']['unattributed']+len(actual)==box['box']['interceptions']
  if not post['club']['pending']:
   p.evaluate('finishIntAudit()');p.get_by_role('button',name='PUNT',exact=True).tap();p.wait_for_function("intAudit().phase==='post'&&intAudit().club.pending",timeout=30000)
  post=p.evaluate('intAudit()');game=post['club']['game'];credit=game['opponentDefense']['interceptions'];assert credit==box['interceptions'],post
  save=p.evaluate("localStorage.getItem('pg-campaign-v1')");p.reload(wait_until='domcontentloaded');assert p.evaluate("localStorage.getItem('pg-campaign-v1')")==save
  p.locator('#navseason').tap();d=p.get_by_role('dialog');d.get_by_role('button',name='OPEN DYNASTY HUB').tap();d.get_by_role('tab',name='Team stats').tap()
  section=d.get_by_role('region',name='Recorded player interceptions');assert section.is_visible()
  assert section.get_by_text(f"{len(actual)} / {box['box']['interceptions']} recorded physical interceptions attributed",exact=False).is_visible()
  for row in credit['players']:assert section.get_by_role('row').filter(has_text=row['name']).is_visible()
  assert p.evaluate("localStorage.getItem('pg-campaign-v1')")==save and before['career']==post['career'] and not errors,errors
  d.get_by_role('tab',name='History').tap()
  career=d.get_by_role('region',name='Recorded defensive career')
  career.get_by_text('Saved defensive credits across years',exact=True).tap()
  named=credit['players'][0];pick=career.get_by_label('Defensive player across seasons')
  pick.select_option(named['id'])
  regular=career.get_by_role('region',name='Regular season defensive career ledger')
  current=regular.get_by_role('row').filter(has_text='Year 1 · Current')
  values=current.locator('td').all_text_contents()
  assert values[:5]==['1/1','1',str(named['direct']+named['deflected']),str(named['direct']),str(named['deflected'])],values
  tackles=(game['opponentDefense'].get('tackleContacts') or {}).get('players',[])
  t=next((r for r in tackles if r['id']==named['id']),None)
  assert values[5]=='—'
  assert values[6:]==([str(t['run']+t['receive']),str(t['run']),str(t['receive'])] if t else ['—','—','—']),values
  picks=pick.locator('option').all_text_contents();assert len(picks)>0
  contactRows={}
  for t in tackles:
   pick.select_option(t['id'])
   v=current.locator('td').all_text_contents()
   iv=next((q for q in credit['players'] if q['id']==t['id']),None)
   assert v==['1/1','1']+([str(iv['direct']+iv['deflected']),str(iv['direct']),str(iv['deflected'])] if iv else ['—','—','—'])+['—']+[str(t['run']+t['receive']),str(t['run']),str(t['receive'])],v
   contactRows[t['id']]=v
  pick.select_option(named['id'])
  assert current.locator('td').all_text_contents()==values
  assert career.get_by_role('region',name='Playoffs defensive career ledger').locator('tfoot td').all_text_contents()==['0/0','—','—','—','—','—','—','—','—']
  assert p.evaluate("localStorage.getItem('pg-campaign-v1')")==save
  d.locator('#dashclose').tap();assert p.evaluate('finishDefenseCareerTestSeason()')==game
  p.reload(wait_until='domcontentloaded');p.get_by_role('button',name='START NEW SEASON',exact=True).tap(timeout=20000)
  p.get_by_role('button',name='SNAP BALL',exact=True).wait_for(timeout=20000)
  stored=p.evaluate("JSON.parse(localStorage.getItem('pg-campaign-v1'))")
  assert stored['dynasty']['year']==2 and stored['dynasty']['results']==[] and stored['dynasty']['prior'][-1]['results']==[game]
  assert stored['career']==post['career']
  p.reload(wait_until='domcontentloaded');afterSave=p.evaluate("localStorage.getItem('pg-campaign-v1')")
  p.locator('#navseason').tap();d=p.get_by_role('dialog');d.get_by_role('button',name='OPEN DYNASTY HUB').tap();d.get_by_role('tab',name='History').tap()
  career=d.get_by_role('region',name='Recorded defensive career');career.get_by_text('Saved defensive credits across years',exact=True).tap()
  career.get_by_label('Defensive player across seasons').select_option(named['id'])
  regular=career.get_by_role('region',name='Regular season defensive career ledger')
  assert regular.get_by_role('row').filter(has_text='Year 1 · Archived').locator('td').all_text_contents()==values
  assert regular.get_by_role('row').filter(has_text='Year 2 · Current').locator('td').all_text_contents()==['0/0','—','—','—','—','—','—','—','—']
  assert regular.locator('tfoot td').all_text_contents()==values
  for id,expectedRow in contactRows.items():
   career.get_by_label('Defensive player across seasons').select_option(id)
   assert regular.get_by_role('row').filter(has_text='Year 1 · Archived').locator('td').all_text_contents()==expectedRow
   assert regular.locator('tfoot td').all_text_contents()==expectedRow
  assert p.evaluate("localStorage.getItem('pg-campaign-v1')")==afterSave and not errors,errors
  assert d.locator('#dashbody').evaluate('(e)=>e.scrollWidth<=e.clientWidth+2')
  print(json.dumps({'width':w,'actualPunt':True,'workerPickCount':len(actual),'credit':credit,'terminalContacts':tackles,'verifiedContactRows':contactRows,'playerLedger':values,'actualRollover':True,'archivedExact':True,'saveReadOnly':True}),flush=True);c.close()
 b.close()
