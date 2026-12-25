"""Actual phone-sized browser input, matched old immediate/new explicit run calls.
BASELINE_ROOT is optional; baseline must be the prior immediate-snap release.
Test fixtures create isolated saves, never modify a real franchise.
"""
import hashlib,json,mimetypes,os
from pathlib import Path
from datetime import datetime,timezone
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
root=Path(os.environ.get('PG_MESH_ROOT',Path(__file__).resolve().parents[1]));base='https://pab55.github.io/Pocket-General-/'
hook="""
window.stageAudit=()=>({mode,phase,role:activeCoachRole(),seed:seedPlay,concept:s[0],coverage:s[5],spot:s[3],down:s[1],need:s[2],aud,style:passStyle,called:calledRun&&structuredClone(calledRun),pending:pendingRunMesh&&{...pendingRunMesh},settled:!preShift,motion:structuredClone(motionLog),frame:copyFrame(frameAt(0)),routes:structuredClone(s[6]),protection:{...protection},manual:!manualQBLocked(),snapCall:franchiseSnapCall&&{...franchiseSnapCall},stats:structuredClone(sessionStats),rating:gameRating(sessionStats),calls:camp?.playerGameLog?.calls??null,record:record&&{result:record.result,gain:record.gain,reason:record.deadReason,end:record.end,broken:record.brokenTackles,epa:record.epa,score:record.score,runConcept:record.runConcept,optionAdvice:record.optionAdvice,optionDecision:record.optionDecision,frames:record.runFrames},backend:performanceBackend(),skinned:engine2PreviewGPU?.batch?.skinnedTeam===true,skinActors:engine2PreviewGPU?.batch?.stats?.skinActors??0});
window.stageSetup=async(kind)=>{await loadCalibration();await requestRosters();if(kind==='dynasty'||kind==='season'){const club=ensureRoster(makeCamp(kind,1,[],'BUF'));campaigns[kind]=club;beginCampaign(kind);if(kind==='dynasty')club.coachRole='both';restoreCampaign();return club.team;}};
window.stagePin=async()=>{await loadHostedSeason(false);await loadCalibration();await requestRosters();deckSerial=1798142400000;scenarioCache.clear();lastScenario=null;usedScripts.clear();prep();return scenarioKey();};
window.meshAudit=()=>({firstStep:frameAt(7/60).rx[4].x-frameAt(0).rx[4].x,side:Math.sign(frameAt(0).rx[4].x),anchor:typeof designedHandoffAnchor==='function'?designedHandoffAnchor():null,mesh:meshTime(0),recordFrames:record?.runFrames?.map(f=>({qb:f.qb,runner:f.runner}))??null,catchAt:record?.catchAt??null});
window.stagePairInput=null;const snapBefore=snap;snap=()=>{window.stagePairInput=structuredClone(simulationInput());snapBefore();};
window.runCatalogAudit=()=>Object.keys(runConcepts);
window.forceUnreachable=()=>{const prev=meshTime;meshTime=()=>null;window.restoreMesh=()=>{meshTime=prev;};};
"""
def start(b,width,kind,role,repo,three=False,fallback=False):
 raw=(repo/'index.html').read_text();i=raw.rindex('})();');html=raw[:i]+hook+raw[i:]
 c=b.new_context(viewport={'width':width,'height':844 if width==390 else 658},is_mobile=True,has_touch=True,service_workers='block',device_scale_factor=2)
 if fallback:c.add_init_script('window.Worker=undefined')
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

def test(b,w,kind,three,fallback,motion):
 c,p,err=start(b,w,kind,'both',root,three,fallback)
 if motion:
  initial=p.evaluate('meshAudit().side');assert initial!=0
  if not button(p,'MOTION').is_visible():p.locator('#vplaymenu').tap()
  button(p,'MOTION').tap();button(p,'CUSTOM MOTION').tap();p.locator('#vtargets [data-receiver="4"]').tap()
  button(p,'BACKFIELD L' if initial>0 else 'BACKFIELD R').tap()
  p.wait_for_function("stageAudit().phase==='pre'&&stageAudit().settled&&stageAudit().motion.length>0",timeout=45000)
  assert p.evaluate('meshAudit().side')==-initial
 side=p.evaluate('meshAudit().side');assert side!=0
 direction='LEFT' if side>0 else 'RIGHT'
 cached=save(p);call(p,'GAP','COUNTER',direction);assert state(p)['phase']=='pre' and save(p)==cached
 plan=p.evaluate('meshAudit()');assert plan['anchor'] and plan['mesh'] is not None and plan['firstStep']* (1 if direction=='RIGHT' else -1)<0,plan
 snap(p);button(p,'TEACH TAPE').wait_for(timeout=45000)
 post=state(p);rec=post['record'];assert rec['result']=='HANDOFF',rec
 if three:assert post['skinned'] and post['skinActors']==22
 evidence=p.evaluate('meshAudit()');frames=evidence['recordFrames'];assert len(frames)>1 and all(f['qb'] for f in frames)
 import math
 minGap=min(math.hypot(f['qb']['x']-f['runner']['x'],f['qb']['z']-f['runner']['z']) for f in frames);assert minGap>=.72,minGap
 button(p,'TEACH TAPE').tap();p.wait_for_function("stageAudit().phase==='film'")
 p.locator('#vtapeadvanced').tap();p.locator('#vscrub').press('End')
 assert state(p)['record']==rec and not err,err
 inp=p.evaluate('stagePairInput');receipt=hashlib.sha256(json.dumps({'input':inp,'record':rec,'stats':post['stats'],'calls':post['calls']},sort_keys=True,separators=(',',':')).encode()).hexdigest()
 print(json.dumps({'width':w,'kind':kind,'3d':three,'fallback':fallback,'motion':motion,'side':side,'dir':direction,'mesh':plan['mesh'],'firstStep':plan['firstStep'],'anchor':plan['anchor'],'minGap':minGap,'receipt':receipt,'record':{k:v for k,v in rec.items() if k!='frames'},'epa':rec['epa'],'errors':err}),flush=True);c.close();return receipt
def same_side(b,w,repo):
 c,p,err=start(b,w,'coach','both',repo)
 side=p.evaluate('meshAudit().side');direction='RIGHT' if side>0 else 'LEFT'
 call(p,'GAP','COUNTER',direction);assert p.evaluate('meshAudit().anchor') is None
 snap(p);button(p,'TEACH TAPE').wait_for(timeout=45000);post=state(p);rec=post['record']
 assert rec['result']=='HANDOFF' and all(not f.get('qb') for f in p.evaluate('meshAudit().recordFrames'))
 result={'input':p.evaluate('stagePairInput'),'record':rec,'stats':post['stats'],'calls':post['calls']}
 assert not err,err;c.close();return result
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
 if os.getenv('PG_SAME_BASE'):
  old=same_side(b,320,Path(os.environ['PG_SAME_BASE']));new=same_side(b,320,root);assert old==new
  print(json.dumps({'actualSameSideExact':True,'record':{k:v for k,v in new['record'].items() if k!='frames'}}),flush=True)
 else:
  for w,kind,three,motion in [(320,'coach',False,False),(390,'dynasty',True,False),(390,'coach',False,True)]:
   a=test(b,w,kind,three,False,motion);z=test(b,w,kind,three,True,motion);assert a==z,(a,z)
 b.close()
