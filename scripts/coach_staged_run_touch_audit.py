"""Actual phone-sized browser input, matched old immediate/new explicit run calls.
BASELINE_ROOT is optional; baseline must be the prior immediate-snap release.
Test fixtures create isolated saves, never modify a real franchise.
"""
import hashlib,json,mimetypes,os
from pathlib import Path
from datetime import datetime,timezone
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1];base='https://pab55.github.io/Pocket-General-/'
hook="""
window.stageAudit=()=>({mode,phase,role:activeCoachRole(),seed:seedPlay,concept:s[0],coverage:s[5],spot:s[3],down:s[1],need:s[2],aud,style:passStyle,called:calledRun&&structuredClone(calledRun),pending:pendingRunMesh&&{...pendingRunMesh},settled:!preShift,motion:structuredClone(motionLog),frame:copyFrame(frameAt(0)),routes:structuredClone(s[6]),protection:{...protection},manual:!manualQBLocked(),snapCall:franchiseSnapCall&&{...franchiseSnapCall},stats:structuredClone(sessionStats),rating:gameRating(sessionStats),calls:camp?.playerGameLog?.calls??null,record:record&&{result:record.result,gain:record.gain,reason:record.deadReason,end:record.end,broken:record.brokenTackles,epa:record.epa,score:record.score,runConcept:record.runConcept,optionAdvice:record.optionAdvice,optionDecision:record.optionDecision,frames:record.runFrames},backend:performanceBackend(),skinned:engine2PreviewGPU?.batch?.skinnedTeam===true,skinActors:engine2PreviewGPU?.batch?.stats?.skinActors??0});
window.stageSetup=async(kind)=>{await loadCalibration();await requestRosters();if(kind==='dynasty'||kind==='season'){const club=ensureRoster(makeCamp(kind,1,[],'BUF'));campaigns[kind]=club;beginCampaign(kind);if(kind==='dynasty')club.coachRole='both';restoreCampaign();return club.team;}};
window.stagePin=async()=>{await loadHostedSeason(false);await loadCalibration();await requestRosters();deckSerial=1798142400000;scenarioCache.clear();lastScenario=null;usedScripts.clear();prep();return scenarioKey();};
window.stagePairInput=null;const snapBefore=snap;snap=()=>{window.stagePairInput=structuredClone(simulationInput());snapBefore();};
window.runCatalogAudit=()=>Object.keys(runConcepts);
window.forceUnreachable=()=>{const prev=meshTime;meshTime=()=>null;window.restoreMesh=()=>{meshTime=prev;};};
"""
def start(b,width,kind,role,repo,three=False):
 raw=(repo/'index.html').read_text();i=raw.rindex('})();');html=raw[:i]+hook+raw[i:]
 c=b.new_context(viewport={'width':width,'height':844 if width==390 else 658},is_mobile=True,has_touch=True,service_workers='block',device_scale_factor=2)
 def route(q):
  if not q.request.url.startswith(base):return q.abort()
  f=urlsplit(q.request.url[len(base):]).path or 'index.html'
  try:q.fulfill(body=html if f=='index.html' else (repo/f).read_bytes(),content_type=mimetypes.guess_type(f)[0] or 'application/octet-stream')
  except OSError:q.abort()
 c.route('**/*',route);p=c.new_page();err=[];p.on('pageerror',lambda e:err.append(str(e)));p.clock.set_fixed_time(datetime(2026,12,24,20,tzinfo=timezone.utc))
 p.goto(base+('?engine2=1&engine2surface=shared&engine2mesh=resident&engine2asset=skinnedteam' if three else ''),wait_until='domcontentloaded')
 if kind in ['dynasty','season']:assert p.evaluate('stageSetup',kind)=='BUF'
 elif kind=='coach':p.locator('#vgamesettings > summary').tap();p.locator('#vmode').select_option('coach')
 p.wait_for_function(f"stageAudit().phase==='pre'&&stageAudit().mode==='{kind}'&&stageAudit().settled")
 if kind in ['coach','dynasty']:p.locator('#vcoachrole').select_option(role)
 p.evaluate('stagePin()');p.wait_for_function("stageAudit().phase==='pre'&&stageAudit().settled")
 return c,p,err
def button(p,n):return p.get_by_role('button',name=n,exact=True)
def call(p,group,name,dir):
 for label in ['RUN BALL',group,name,dir]:button(p,label).tap()
def snap(p):button(p,'SNAP BALL').tap()
def state(p):return p.evaluate('stageAudit()')
def save(p):return p.evaluate("localStorage.getItem('pg-campaign-v1')")
def play(b,width,kind,role,group,name,dir,decision,repo,staged,three=False):
 c,p,err=start(b,width,kind,role,repo,three)
 before=state(p);cached=save(p);call(p,group,name,dir)
 if staged:
  after=state(p)
  assert after['phase']=='pre' and after['pending'] is None and after['snapCall'] is None and after['record'] is None
  assert after['called']['name']==name and after['called']['dir']==(-1 if dir=='LEFT' else 1)
  assert after['stats']==before['stats'] and save(p)==cached
  assert all(after[k]==before[k] for k in ['seed','coverage','spot','down','need'])
  assert name in p.locator('#vconcept').inner_text()
  assert button(p,'SNAP BALL').is_visible() and not p.locator('#vtargets').is_visible()
  snap(p)
 else:
  # Season and old baseline snap on direction selection, not a separate tap.
  assert state(p)['phase']!='pre',state(p)
 if decision:
  button(p,decision).wait_for(timeout=20000);button(p,decision).tap()
 else:
  # The automatic QB or designed handoff/keep must not expose manual pass controls.
  if state(p)['phase']=='live':assert not p.locator('#vtargets').is_visible()
 button(p,'TEACH TAPE').wait_for(timeout=45000)
 post=state(p);r=post['record'];assert r['result'] in ['HANDOFF','QB RUN'] and isinstance(r['epa']['value'],(int,float)),post
 if name.startswith('QB ') or decision=='QB KEEP':assert r['result']=='QB RUN'
 if decision=='GIVE TO RB':assert r['result']=='HANDOFF'
 if kind=='dynasty':
  assert len(post['calls']['entries'])==1 and post['calls']['entries'][0]['name']==name and post['calls']['entries'][0]['style']=='run',post['calls']
 if three:assert post['skinned'] and post['skinActors']==22
 inp=p.evaluate('stagePairInput')
 assert inp['calledRun']['name']==name and inp['calledRun']['dir']==(-1 if dir=='LEFT' else 1)
 button(p,'TEACH TAPE').tap();p.wait_for_function("stageAudit().phase==='film'")
 assert state(p)['record']==r and not err,err
 info={'width':width,'kind':kind,'role':role,'name':name,'dir':dir,'decision':decision,'staged':staged,'3d':three,'result':{k:v for k,v in r.items() if k!='frames'},'frameCount':len(r['frames']),'inputSHA':hashlib.sha256(json.dumps(inp,sort_keys=True).encode()).hexdigest(),'recordSHA':hashlib.sha256(json.dumps(r,sort_keys=True).encode()).hexdigest(),'saveReadOnlyCall':staged,'rating':post['rating']}
 c.close();return info,inp,r,post['stats'],post['calls']
groups={'ZONE':['INSIDE ZONE','MID ZONE','OUTSIDE ZONE','SPLIT ZONE','DUO'],'GAP':['POWER','COUNTER','ISO','TRAP','WHAM'],'PERIMETER':['TOSS','SWEEP','PIN & PULL','LEAD OUTSIDE'],'CHANGEUP':['DRAW'],'QUARTERBACK':['QB POWER','QB DRAW','QB SNEAK','QB SWEEP','ZONE READ','POWER READ']}
with sync_playwright() as pw:
 three=os.getenv('RUN_STAGE_3D')=='1'
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'] if three else ['--disable-gpu','--no-sandbox'])
 if os.getenv('RUN_STAGE_CATALOG')=='1':
  for width,kind in [(320,'coach'),(390,'dynasty')]:
   c,p,err=start(b,width,kind,'both',root);before=state(p);cached=save(p)
   count=0
   assert set(p.evaluate('runCatalogAudit()'))==set(sum(groups.values(),[]))
   for group,names in groups.items():
    for name in names:
     for dir in ['LEFT','RIGHT']:
      call(p,group,name,dir);after=state(p)
      assert after['phase']=='pre' and after['pending'] is None and after['snapCall'] is None and after['called']['name']==name and after['called']['dir']==(-1 if dir=='LEFT' else 1)
      assert after['stats']==before['stats'] and save(p)==cached
      count+=1
   # Cancel to screen, conventional call, then coordinator call; no accidental run.
   button(p,'CALL PASS').tap();button(p,'RB SCREEN').tap();assert state(p)['called'] is None and state(p)['style']=='screen'
   call(p,'ZONE','INSIDE ZONE','LEFT');button(p,'CALL PASS').tap();button(p,'STICK').tap();assert state(p)['called'] is None and state(p)['style']=='standard'
   call(p,'ZONE','INSIDE ZONE','LEFT')
   p.locator('#vcoachrole').select_option('qb');r=state(p)
   assert r['called'] is None and r['style']=='standard' and r['routes']==before['routes'] and r['frame']==before['frame'] and not button(p,'RUN BALL').is_visible()
   p.locator('#vcoachrole').select_option('both')
   call(p,'ZONE','INSIDE ZONE','RIGHT')
   # Force an unavailable exchange solely to exercise guard, then restore actual model.
   p.evaluate('forceUnreachable()');snap(p);assert state(p)['phase']=='pre' and state(p)['pending'] is None and state(p)['snapCall'] is None and 'No reachable exchange' in p.locator('#vmsg').inner_text();p.evaluate('restoreMesh()')
   p.locator('#vplaymenu').tap();assert not button(p,'PROTECTION').is_visible()
   button(p,'MOTION').tap();button(p,'QUICK SHIFT').tap()
   p.wait_for_function("stageAudit().phase==='pre'&&stageAudit().motion.length>0",timeout=45000)
   assert state(p)['called']['name']=='INSIDE ZONE' and state(p)['pending'] is None
   # Legal motion may make an exchange impossible, which is correctly refused.
   snap(p)
   if state(p)['phase']=='pre':
    assert 'No reachable exchange' in p.locator('#vmsg').inner_text()
   else:
    button(p,'TEACH TAPE').wait_for(timeout=45000);assert state(p)['record']['result']=='HANDOFF'
   assert not err,err
   print(json.dumps({'width':width,'kind':kind,'conceptDirections':count,'screenAndPassCancel':True,'qbRoleReset':True,'unreachableGuard':True,'motionPermitted':True,'postMotionPhase':state(p)['phase']}),flush=True);c.close()
 else:
  cases=[(390,'coach','both','ZONE','INSIDE ZONE','LEFT',None)] if three else [(320,'coach','both','ZONE','INSIDE ZONE','LEFT',None),(390,'dynasty','both','ZONE','INSIDE ZONE','RIGHT',None),(320,'dynasty','both','GAP','POWER','LEFT',None),(390,'coach','both','QUARTERBACK','QB SNEAK','RIGHT',None),(320,'coach','both','QUARTERBACK','ZONE READ','LEFT','GIVE TO RB'),(390,'dynasty','both','QUARTERBACK','ZONE READ','RIGHT','QB KEEP'),(390,'coach','coach','QUARTERBACK','POWER READ','LEFT',None),(320,'dynasty','coach','PERIMETER','SWEEP','RIGHT',None),(390,'season','both','ZONE','INSIDE ZONE','RIGHT',None)]
  for args in cases:
   staged=args[1]!='season'; current=play(b,*args,root,staged,three)
   if ref:=os.getenv('BASELINE_ROOT'):
    old=play(b,*args,Path(ref),False,three)
    if current[1:]!=old[1:]:
     for k in current[1]:
      if current[1][k]!=old[1].get(k):print('DIFF INPUT',k,str(current[1][k])[:350],str(old[1].get(k))[:350],flush=True)
     Path('/tmp/pg-v109-pair-diff.json').write_text(json.dumps({'current':current[1],'old':old[1]},indent=2))
     raise AssertionError((current[0],old[0]))
    current[0]['pairedExact']=True
   print(json.dumps(current[0]),flush=True)
 b.close()
