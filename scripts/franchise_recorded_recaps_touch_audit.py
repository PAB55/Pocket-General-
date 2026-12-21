import json,mimetypes,os
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[1];base='https://pab55.github.io/Pocket-General-/'
source=(root/'index.html').read_text();i=source.rindex('})();')
source=source[:i]+"""
// Controlled browser fixture: pin field/game state; resolve every snap through
// the production resolver and feed the actual stat recorder and final saver.
window.recordTwoResolvedGames=()=>{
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
    for(let sample=0;sample<40&&!chosen;sample++){
     seedPlay=++seed;
     if(kind==='run'){
      calledRun={name:'INSIDE ZONE',dir:1,...runConcepts['INSIDE ZONE']};passStyle='rpo';buildSim();
      const end=meshTime(0);if(end===null)continue;
      const e=runAfterCatch({i:-1,result:'HANDOFF',gain:0,score:0,end});
      if((week===1?e.gain<=2:e.gain>=4)&&e.runFrames?.length>1)chosen=e;
     }else{
      calledRun=null;passStyle='standard';buildSim();
      for(const slot of [0,1,2,3,4]){
       const at=.82;if(!availableReceiver(slot,at))continue;
       const e=resolvePassFlight(evaluate(slot,'bullet',at));
       if(week===1&&e.result==='INCOMPLETE'){chosen=e;break;}
       if(week===2&&e.result==='COMPLETE'){chosen=runAfterCatch(e);break;}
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
 return {snapshots,qb:qb.name,id:qb.id,runners};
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
  p.goto(base,wait_until='domcontentloaded')
  result=p.evaluate('recordTwoResolvedGames()')
  print(json.dumps(dict(width=w,rushYards=[g["stats"]["rushYds"] for g in result["snapshots"]],passYards=[g["stats"]["passYds"] for g in result["snapshots"]])),flush=True)
  for ix,g in enumerate(result['snapshots']):
   gstats=g['stats'];log=g['playerLog'];lines=log['lines'];rb=[r for r in lines if r['pos']=='RB' and r['stats'].get('rushAttempts')];qb=[r for r in lines if r['id']==result['id']][0]
   assert [log['startSnap'],log['trackedSnaps'],len(rb),gstats['rushAtt']]==[0,18,1,8],g
   assert rb[0]['stats']['rushAttempts']==8
   assert rb[0]['stats'].get('rushYards',0)==sum(result['runners'][ix*8:ix*8+8])==gstats['rushYds']
   assert qb['stats']['attempts']==10 and qb['stats'].get('catches',0)==ix*10
  save=lambda:p.evaluate("localStorage.getItem('pg-campaign-v1')")
  before=save()
  p.reload(wait_until='domcontentloaded')
  d=p.get_by_role('dialog')
  p.locator('#navseason').tap();d.get_by_role('button',name='OPEN DYNASTY HUB').tap()
  d.get_by_role('tab',name='Recaps').tap()
  pane=d.locator('#fp-recaps')
  assert pane.get_by_role('region',name='QB week-to-week form').is_visible()
  assert pane.get_by_role('region',name='Run game week-to-week form').is_visible()
  assert not pane.get_by_role('region',name='QB depth chart follow-up').is_visible()
  pane.locator(':scope > details > summary').filter(has_text='Week 1').tap()
  assert pane.get_by_role('region',name='QB depth chart follow-up').get_by_text('0/10 for 0 yd',exact=False).is_visible()
  latest=result['snapshots'][1]
  running=next(r for r in latest['playerLog']['lines'] if r['pos']=='RB' and r['stats'].get('rushAttempts'))
  assert pane.locator('.scoreline').filter(has_text=running['name']).get_by_text('8 carries, '+str(latest['stats']['rushYds'])+' rush yd',exact=False).first.is_visible()
  assert pane.evaluate('(e)=>e.scrollWidth<=e.clientWidth+2')
  d.get_by_role('tab',name='History').tap()
  hist=d.locator('#fp-history');hist.get_by_text('QB depth chart history · 1',exact=True).tap()
  assert hist.get_by_text('Week 1 · '+result['snapshots'][0]['opponent']+' · 0/10 for 0 pass yd',exact=True).is_visible()
  assert before==save() and not errors,errors
  print(json.dumps(dict(width=w,resolvedSnaps=36,rushingPlayersReconcile=True,bothRecapNotes=True,boxScore=True,history=True,unchangedSave=True)),flush=True)
  c.close()
 b.close()
