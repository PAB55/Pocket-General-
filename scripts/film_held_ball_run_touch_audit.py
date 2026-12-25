"""Actual Coach/Dynasty handoffs and QB run, Film Room carried-ball check.
Isolated saves and fixed deck clock; no native-device performance claim.
"""
import hashlib,json,mimetypes,os
from pathlib import Path
from datetime import datetime,timezone
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
root=Path(os.environ.get('PG_FILM_ROOT',Path(__file__).resolve().parents[1]));base='https://pab55.github.io/Pocket-General-/'
hook="""
window.stageAudit=()=>({mode,phase,role:activeCoachRole(),seed:seedPlay,concept:s[0],coverage:s[5],spot:s[3],down:s[1],need:s[2],aud,style:passStyle,called:calledRun&&structuredClone(calledRun),pending:pendingRunMesh&&{...pendingRunMesh},settled:!preShift,motion:structuredClone(motionLog),frame:copyFrame(frameAt(0)),routes:structuredClone(s[6]),protection:{...protection},manual:!manualQBLocked(),snapCall:franchiseSnapCall&&{...franchiseSnapCall},stats:structuredClone(sessionStats),rating:gameRating(sessionStats),calls:camp?.playerGameLog?.calls??null,record:record&&{result:record.result,gain:record.gain,reason:record.deadReason,end:record.end,broken:record.brokenTackles,epa:record.epa,score:record.score,runConcept:record.runConcept,optionAdvice:record.optionAdvice,optionDecision:record.optionDecision,frames:record.runFrames},backend:performanceBackend(),skinned:engine2PreviewGPU?.batch?.skinnedTeam===true,skinActors:engine2PreviewGPU?.batch?.stats?.skinActors??0});
window.stageSetup=async(kind)=>{await loadCalibration();await requestRosters();if(kind==='dynasty'||kind==='season'){const club=ensureRoster(makeCamp(kind,1,[],'BUF'));campaigns[kind]=club;beginCampaign(kind);if(kind==='dynasty')club.coachRole='both';restoreCampaign();return club.team;}};
window.stagePin=async()=>{await loadHostedSeason(false);await loadCalibration();await requestRosters();deckSerial=1798142400000;scenarioCache.clear();lastScenario=null;usedScripts.clear();prep();return scenarioKey();};
window.stagePairInput=null;const snapBefore=snap;snap=()=>{window.stagePairInput=structuredClone(simulationInput());snapBefore();};
"""

HOOK='''let ballCalls=[];const drawFrameOriginal=drawFrame;drawFrame=function(...args){ballCalls=[];return drawFrameOriginal(...args)};
const oldCircle=circle;circle=function(...a){if(a[3]==='#a96338'&&a[4]==='#ffe5b3')ballCalls.push({kind:'held',x:a[0],y:a[1],r:a[2]});return oldCircle(...a);};
const oldFootball=drawFootball;drawFootball=function(...a){ballCalls.push({kind:'football',x:a[0],y:a[1],r:a[2]});return oldFootball(...a);};
window.ballAudit=()=>{let q=project(visualQB(t));return {phase,stage:teachStage,t,release:record?.release??null,catchAt:record?.catchAt??null,recordEnd:record?.end??null,ballCalls:[...ballCalls],anchor:{x:q.x+4,y:q.y-5},backend:performanceBackend(),alt:!!filmAlt};};
'''
hook+=HOOK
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
def run(b,w,kind,name,group,direction,three):
 c,p,err=start(b,w,kind,'both',root,three)
 cached=save(p);call(p,group,name,direction);assert state(p)['phase']=='pre' and save(p)==cached
 snap(p);button(p,'TEACH TAPE').wait_for(timeout=45000)
 post=state(p);r=post['record'];assert r['result'] in ('HANDOFF','QB RUN'),r
 if three:assert post['skinned'] and post['skinActors']==22
 button(p,'TEACH TAPE').tap();p.wait_for_function("stageAudit().phase==='film'")
 p.locator('#vtapeadvanced').tap();p.wait_for_function("ballAudit().phase==='film'&&ballAudit().stage===-1")
 slider=p.locator('#vscrub');slider.scroll_into_view_if_needed()
 info=p.evaluate('ballAudit()');assert info['catchAt']>0,info
 def at(frac):
  slider.scroll_into_view_if_needed();box=slider.bounding_box();p.touchscreen.tap(box['x']+8+(box['width']-16)*frac,box['y']+box['height']/2)
  p.wait_for_timeout(100);return p.evaluate('ballAudit()')
 before=at(.30*info['catchAt']/info['recordEnd']);middle=at(.75*info['catchAt']/info['recordEnd']);after=at(.97)
 assert before['t']<info['catchAt'] and middle['t']<info['catchAt'] and after['t']>info['catchAt']
 assert state(p)['record']==r and not err,err
 if os.getenv('PG_BALL_EXPECT')=='candidate':
  for row in (before,middle):assert row['ballCalls']==[{'kind':'held','x':row['anchor']['x'],'y':row['anchor']['y'],'r':2.4}],row
 elif os.getenv('PG_BALL_EXPECT')=='baseline':assert not before['ballCalls'] and not middle['ballCalls']
 assert len(after['ballCalls'])==1 and after['ballCalls'][0]['kind']=='football',after
 result={'record':r,'stats':post['stats'],'calls':post['calls'],'input':p.evaluate('stagePairInput')}
 receipt=hashlib.sha256(json.dumps(result,sort_keys=True,separators=(',',':')).encode()).hexdigest()
 print(json.dumps({'width':w,'kind':kind,'name':name,'three':three,'before':before,'middle':middle,'after':after,'record':{k:v for k,v in r.items() if k!='frames'},'rating':post['rating'],'receipt':receipt,'errors':err}),flush=True);c.close()
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
 for w,kind,name,group,direction,three in [(320,'coach','INSIDE ZONE','ZONE','LEFT',False),(390,'dynasty','POWER','GAP','RIGHT',True),(390,'coach','QB POWER','QUARTERBACK','RIGHT',False)]:run(b,w,kind,name,group,direction,three)
 b.close()
