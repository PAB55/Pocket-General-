"""Phone touch, actual display art and matched old/new run and pass receipts.
No physical iPhone claims. Pin full real snapshot and deterministic deck key
only in isolated QA contexts. All run outcomes are produced by the game.
"""
import json,mimetypes,os,hashlib
from pathlib import Path
from datetime import datetime,timezone
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
from PIL import Image,ImageChops
root=Path(__file__).resolve().parents[1];baseline=Path(os.environ['BASELINE_ROOT']);out=Path(os.environ.get('AUDIT_DIR','/tmp'));out.mkdir(parents=True,exist_ok=True)
base='https://pab55.github.io/Pocket-General-/'
hook="""
window.artAudit=()=>({mode,phase,role:activeCoachRole(),settled:!preShift,called:calledRun&&structuredClone(calledRun),seed:seedPlay,scenario:scenarioInfo.id,elapsed:t,paths:typeof runDesignPaths==='function'&&calledRun&&phase==='pre'?runDesignPaths(calledRun,frameAt(0).rx[4],qb(0),goal()):[],trail:typeof runReviewTrail==='function'&&record&&phase==='film'?runReviewTrail(record,t):[],record:record&&{result:record.result,gain:record.gain,end:record.end,catchAt:record.catchAt,score:record.score,epa:record.epa,runConcept:record.runConcept,optionDecision:record.optionDecision,optionAdvice:record.optionAdvice,frames:record.runFrames},stats:structuredClone(sessionStats),calls:camp?.playerGameLog?.calls??null,backend:performanceBackend(),skinActors:engine2PreviewGPU?.batch?.stats?.skinActors??0,skinned:engine2PreviewGPU?.batch?.skinnedTeam===true,artTrace:{...artTrace}});
window.artSetup=async(kind)=>{await loadHostedSeason(false);await loadCalibration();await requestRosters();if(kind==='dynasty'||kind==='season'){const club=ensureRoster(makeCamp(kind,1,[],'BUF'));campaigns[kind]=club;beginCampaign(kind);if(kind==='dynasty')club.coachRole='both';restoreCampaign();return club.team;}};
window.artPin=async()=>{await loadHostedSeason(false);await loadCalibration();await requestRosters();deckSerial=1798142400000;scenarioCache.clear();lastScenario=null;usedScripts.clear();prep();};
let artTrace={passArrows:0,passLandmarks:0,runDesign:0,runFilm:0};
window.artClear=()=>{artTrace={passArrows:0,passLandmarks:0,runDesign:0,runFilm:0};draw();};
const oldArrow=routeArrow;routeArrow=(...args)=>{if(calledRun&&['pre','film'].includes(phase))artTrace.passArrows++;return oldArrow(...args);};
const oldLandmark=routeBreakLandmark;routeBreakLandmark=(...args)=>{if(calledRun)artTrace.passLandmarks++;return oldLandmark(...args);};
if(typeof drawRunDesign==='function'){const old=drawRunDesign;drawRunDesign=(...args)=>{artTrace.runDesign++;return old(...args);};}
if(typeof drawRecordedRun==='function'){const old=drawRecordedRun;drawRecordedRun=(...args)=>{artTrace.runFilm++;return old(...args);};}
window.artInput=null;const oldSnap=snap;snap=()=>{window.artInput=structuredClone(simulationInput());oldSnap();};
window.armArtFreeze=()=>{const old=draw;let ready=false;draw=function(){const v=old();if(!ready&&phase==='live'&&!physicsPending&&t>=.85){ready=true;t=.85;playbackStamp=performance.now()+10000;old();}return v;};window.artReady=()=>ready;};
"""
def start(b,repo,w,kind,three=False):
 raw=(repo/'index.html').read_text();i=raw.rindex('})();');html=raw[:i]+hook+raw[i:]
 c=b.new_context(viewport={'width':w,'height':844 if w==390 else 658},is_mobile=True,has_touch=True,service_workers='block',device_scale_factor=2)
 def route(q):
  if not q.request.url.startswith(base):return q.abort()
  f=urlsplit(q.request.url[len(base):]).path or 'index.html'
  try:q.fulfill(body=html if f=='index.html' else (repo/f).read_bytes(),content_type=mimetypes.guess_type(f)[0] or 'application/octet-stream')
  except OSError:q.abort()
 c.route('**/*',route);p=c.new_page();err=[];p.on('pageerror',lambda e:err.append(str(e)));p.clock.set_fixed_time(datetime(2026,12,24,20,tzinfo=timezone.utc))
 p.goto(base+('?engine2=1&engine2surface=shared&engine2mesh=resident&engine2asset=skinnedteam' if three else ''),wait_until='domcontentloaded')
 if kind in ('dynasty','season'):assert p.evaluate('artSetup',kind)=='BUF'
 elif kind=='coach':p.locator('#vgamesettings > summary').tap();p.locator('#vmode').select_option('coach')
 p.wait_for_function(f"artAudit().phase==='pre'&&artAudit().mode==='{kind}'&&artAudit().settled")
 if kind in ('coach','dynasty'):p.locator('#vcoachrole').select_option('both')
 p.evaluate('artPin()');p.wait_for_function("artAudit().phase==='pre'&&artAudit().settled")
 return c,p,err
def btn(p,n):return p.get_by_role('button',name=n,exact=True)
def state(p):return p.evaluate('artAudit()')
def capture(p,label):
 fn=out/(label+'.png');p.locator('.arena').screenshot(path=str(fn));return fn
def exact_pixels(a,b):
 z=Image.open(a).convert('RGB');q=Image.open(b).convert('RGB');assert z.size==q.size,(z.size,q.size)
 d=ImageChops.difference(z,q);return d.getbbox() is None, sum(1 for px in (d.get_flattened_data() if hasattr(d,'get_flattened_data') else d.getdata()) if px!=(0,0,0))
def play(b,w,kind,group,name,dir,decision,three,repo,new):
 c,p,err=start(b,repo,w,kind,three);save=lambda:p.evaluate("localStorage.getItem('pg-campaign-v1')");cached=save()
 for label in ['RUN BALL',group,name,dir]:btn(p,label).tap()
 assert state(p)['phase']=='pre' and save()==cached
 p.evaluate('artClear()');a=state(p);tag=f'{w}-{kind}-{name.replace(" ","_")}-{dir}-'+('new' if new else 'old')
 pre=capture(p,tag+'-pre')
 if new:
  assert a['artTrace']['passArrows']==a['artTrace']['passLandmarks']==0 and a['artTrace']['runDesign']>0
  assert len(a['paths'])==(2 if name in ('ZONE READ','POWER READ') else 1)
  assert 'aiming lane' in p.locator('#vfield').get_attribute('aria-label')
 else:assert a['artTrace']['passArrows']>0 and not a['paths']
 btn(p,'SNAP BALL').tap()
 if decision:btn(p,decision).tap(timeout=25000)
 btn(p,'TEACH TAPE').wait_for(timeout=45000);post=state(p);r=post['record'];assert r['result'] in ('HANDOFF','QB RUN')
 if three:assert post['skinned'] and post['skinActors']==22 and post['backend']=='gpu-engine2-preview'
 btn(p,'TEACH TAPE').tap();p.wait_for_function("artAudit().phase==='film'")
 title=p.locator('#vtapetitle').inner_text()
 if new:
  assert title=='The run call' and name+' '+dir in p.locator('#vtapetext').inner_text(),(title,p.locator('#vtapetext').inner_text())
  assert not state(p)['trail']
 # Real advanced film then end jump; recorded path never includes future samples.
 p.locator('#vtapeadvanced').tap();p.locator('#vscrub').press('End');p.wait_for_function("artAudit().phase==='film'&&Math.abs(artAudit().elapsed-artAudit().record.end)<1e-8")
 p.evaluate('artClear()');film=state(p);finish=capture(p,tag+'-film')
 assert film['record']==r and not err,err
 if new:
  assert film['artTrace']['runFilm']>0 and film['artTrace']['passArrows']==0 and len(film['trail'])>=1
  last=r['frames'][-1]['runner'];assert abs(film['trail'][-1]['x']-last['x'])<1e-8 and abs(film['trail'][-1]['z']-last['z'])<1e-8
 else:assert film['artTrace']['passArrows']>0
 inp=p.evaluate('artInput')
 ret=(inp,r,post['stats'],post['calls'])
 print(json.dumps({'width':w,'kind':kind,'call':name,'direction':dir,'decision':decision,'weighted3d':three,'new':new,'preTrace':a['artTrace'],'filmTrace':film['artTrace'],'path':a['paths'],'trailPoints':len(film['trail']),'result':r['result'],'gain':r['gain'],'epa':r['epa']['value'],'screenshot':pre.name,'filmScreenshot':finish.name}),flush=True)
 c.close();return ret,pre,finish
def control(b,w,kind,repo,tag,three=False):
 c,p,err=start(b,repo,w,kind,three)
 if kind=='coach':btn(p,'CALL PASS').tap();btn(p,'STICK').tap()
 if kind=='season':p.locator('#vplaymenu').tap();btn(p,'PROTECTION').tap();btn(p,'RPO SLANT').tap()
 pre=capture(p,tag+'-pre');a=state(p);assert not a['paths']
 p.evaluate('armArtFreeze()');btn(p,'SNAP BALL').tap();p.wait_for_function("artReady()&&artAudit().phase==='live'",timeout=20000)
 p.locator('#vtargets button[data-receiver="0"]').tap();p.wait_for_function("artAudit().phase==='choose'")
 p.locator('#vactions [data-pass-style=touch]').tap();btn(p,'TEACH TAPE').wait_for(timeout=45000);r=state(p)
 btn(p,'Compare every throw').tap();assert p.get_by_role('region',name='Every throw at your release').locator('button[data-pass-type]').count()==15
 btn(p,'END').tap();film=capture(p,tag+'-film')
 assert not err,err;c.close();return (r['record'],r['stats'],r['calls']),pre,film
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
 if os.getenv('RUN_ART_CONTROLS')=='1':
  for w,kind,three in [(320,'coach',False),(390,'season',False),(390,'daily',True)]:
   old=control(b,w,kind,baseline,f'{w}-{kind}-base',three);new=control(b,w,kind,root,f'{w}-{kind}-candidate',three)
   assert old[0]==new[0],(old[0],new[0])
   for a,z in zip(old[1:],new[1:]):
    exact,n=exact_pixels(a,z);assert exact,(str(a),str(z),n)
   print(json.dumps({'width':w,'control':kind,'weighted3d':three,'exactRecord':True,'preAndFilmPixelExact':True}),flush=True)
 else:
  cases=[(320,'coach','ZONE','INSIDE ZONE','RIGHT',None,False),(390,'dynasty','PERIMETER','SWEEP','LEFT',None,False),(390,'coach','QUARTERBACK','QB SNEAK','RIGHT',None,False),(390,'coach','QUARTERBACK','ZONE READ','LEFT','QB KEEP',True)]
  for args in cases:
   old=play(b,*args,baseline,False);new=play(b,*args,root,True)
   assert old[0]==new[0],(args,old[0][1],new[0][1])
   a=exact_pixels(old[1],new[1]);z=exact_pixels(old[2],new[2]);assert not a[0] and not z[0]
   print(json.dumps({'pairedExact':True,'width':args[0],'call':args[3],'preChangedPixels':a[1],'filmChangedPixels':z[1]}),flush=True)
 b.close()
