"""Controlled production resolver + real mobile Franchise navigation; not simulated user outcome frequencies."""
import json,mimetypes,os,hashlib
from datetime import datetime,timezone
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

root=Path(os.environ.get('PG_FRANCHISE_SRC',Path(__file__).resolve().parents[1]));baseline=os.getenv('PG_BASELINE')=='1';base='https://pab55.github.io/Pocket-General-/'
source=(root/'index.html').read_text();i=source.rindex('})();')
source=source[:i]+"""
// Controlled browser fixture: pin field/game state; resolve every snap through
// the production resolver and feed the actual stat recorder and final saver.
window.recordTwoSpotlightGames=async()=>{
 await loadHostedSeason(false);await loadCalibration();await requestRosters();
 const club=ensureRoster(makeCamp('dynasty',3,[],'BUF'));
 campaigns.dynasty=club;campaigns.career=ensureRoster(makeCamp('career',5,[],'CHI'));
 beginCampaign('dynasty');
 const originalQB=rosterStarters(club,'QB')[0],qb=club.roster.find(p=>p.pos==='QB'&&p.id!==originalQB.id);
 if(!promoteFranchiseDepth(club,qb.id))throw Error('Promotion failed');
 const runners=[],snapshots=[];
 let seed=121230;
 for(const week of [1,2]){
  club.week=week;club.pending=false;club.next={spot:35,down:1,need:10,n:0,seconds:900};
  club.gameStats=blankStats();club.playerGameLog=null;club.points=24;club.defPoints=13;
  restoreCampaign();settlePreShift();preShift=null;
  for(const kind of ['run','pass']){
   const count=kind==='run'?8:10;
   for(let j=0;j<count;j++){
    let chosen=null;
    for(let sample=0;sample<100&&!chosen;sample++){
     seedPlay=++seed;
     if(kind==='run'){
      calledRun={name:'INSIDE ZONE',dir:1,...runConcepts['INSIDE ZONE']};passStyle='rpo';buildSim();
      const end=meshTime(0);if(end===null)continue;
      const e=runAfterCatch({i:-1,result:'HANDOFF',gain:0,score:0,end});
      if((week===1?e.gain<=2:e.gain>=4)&&e.runFrames?.length>1)chosen=e;
     }else{
      calledRun=null;passStyle='standard';buildSim();
      for(const slot of (week===2?[0]:[0,1,2,3,4])){
       const at=.82;if(!availableReceiver(slot,at))continue;
       const e=resolvePassFlight(evaluate(slot,'bullet',at));
       if(week===1&&e.result==='INCOMPLETE'){chosen=e;break;}
       if(week===2&&e.result==='COMPLETE'){const full=runAfterCatch(e);if(full.gain>=10){chosen=full;break;}}
      }
     }
    }
    if(!chosen)throw Error('No '+kind+' fixture snap in week '+week+' at '+j);
    chosen.gain=Math.round(chosen.gain||0);chosen.epa=settledSnapEPA(chosen,decisionState());
    if(kind==='run')runners.push(chosen.gain);
    updateTracking(chosen);
    club.next.n++;n=club.next.n;
   }
  }
  finishRegulation(club);saveCamp();
  snapshots.push(club.results.at(-1));
 }
 return {snapshots,qb:qb.name,id:qb.id,runners,spotlights:typeof franchiseGameStandouts==='function'?snapshots.map(franchiseGameStandouts):[],verified:snapshots.map(g=>!!franchiseReconciledPlayerLines(g))};
};
"""+source[i:]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--disable-gpu'])
 for w,h in [(320,658),(390,844)]:
  c=b.new_context(viewport={'width':w,'height':h},is_mobile=True,has_touch=True,service_workers='block')
  def route(r):
   if not r.request.url.startswith(base):return r.abort()
   path=urlsplit(r.request.url[len(base):]).path or 'index.html'
   try:r.fulfill(status=200,body=source if path=='index.html' else (root/path).read_bytes(),
      content_type=mimetypes.guess_type(path)[0] or 'application/octet-stream')
   except OSError:r.abort()
  c.route('**/*',route);p=c.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
  p.clock.set_fixed_time(datetime(2026,12,25,18,tzinfo=timezone.utc));p.goto(base,wait_until='domcontentloaded')
  result=p.evaluate('recordTwoSpotlightGames()')
  print(json.dumps(dict(width=w,rushYards=[g["stats"]["rushYds"] for g in result["snapshots"]],passYards=[g["stats"]["passYds"] for g in result["snapshots"]])),flush=True)
  for ix,g in enumerate(result['snapshots']):
   gstats=g['stats'];log=g['playerLog'];lines=log['lines'];rb=[r for r in lines if r['pos']=='RB' and r['stats'].get('rushAttempts')];qb=[r for r in lines if r['id']==result['id']][0]
   assert [log['startSnap'],log['trackedSnaps'],len(rb),gstats['rushAtt']]==[0,18,1,8],g
   assert rb[0]['stats']['rushAttempts']==8
   assert rb[0]['stats'].get('rushYards',0)==sum(result['runners'][ix*8:ix*8+8])==gstats['rushYds']
   assert qb['stats']['attempts']==10 and qb['stats'].get('catches',0)==ix*10
  print(json.dumps(dict(width=w,snapshotSHA=hashlib.sha256(json.dumps(result['snapshots'],sort_keys=True,separators=(',',':')).encode()).hexdigest(),resolved=result['snapshots'][1]['stats']['snaps'])),flush=True)
  save=lambda:p.evaluate("localStorage.getItem('pg-campaign-v1')")
  before=save()
  p.reload(wait_until='domcontentloaded')
  d=p.get_by_role('dialog')
  p.locator('#navseason').tap();d.get_by_role('button',name='OPEN DYNASTY HUB').tap()
  d.get_by_role('tab',name='Overview',exact=True).tap()
  wire=d.get_by_role('region',name='Franchise storylines')
  assert result['verified']==[True,True],result
  if baseline:
   assert not wire.get_by_text('Recorded game standouts',exact=True).count()
   assert before==save() and not errors,errors
   c.close();continue
  assert not result['spotlights'][0],result
  stand=result['spotlights'][1]
  assert stand and any('rec yd' in f for p0 in stand for f in p0['facts']),result
  headline=wire.get_by_text('Recorded game standouts',exact=True)
  assert headline.is_visible(),wire.inner_text()
  article=headline.locator('..')
  for player in stand:
   assert player['name'] in article.inner_text()
   for fact in player['facts']:assert fact in article.inner_text()
  timeline=wire.locator('.pg-wire-timeline');timeline.locator('summary').tap()
  assert timeline.locator('article').count()==2
  rows=timeline.locator('article').all()
  assert 'Week 2' in rows[0].inner_text() and 'Player spotlight:' in rows[0].inner_text()
  assert 'Week 1' in rows[1].inner_text() and 'Player spotlight:' not in rows[1].inner_text()
  assert wire.evaluate('(e)=>e.scrollWidth<=e.clientWidth+2')
  assert before==save() and not errors,errors
  print(json.dumps(dict(width=w,resolvedSnaps=36,spotlight=stand,fullReconciledLogs=True,actualProductionResolver=True,controlledGameBoundary=True,unchangedSave=True,errors=errors)),flush=True)
  c.close()
 b.close()
