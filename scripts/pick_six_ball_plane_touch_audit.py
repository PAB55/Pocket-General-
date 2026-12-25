"""Real 320/390 touch play using a naturally initialized, backed-up Dynasty screen."""
import json,mimetypes,os,sys
from datetime import datetime,timezone
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
base='https://pab55.github.io/Pocket-General-/';root=Path(__file__).resolve().parents[1];old=Path(sys.argv[1]);out=Path(os.environ['AUDIT_DIR'])
hook="""
startReferenceRequest=()=>{cancelReferenceRequest();};
let auditAt=null,auditReady=false,active=new Set(),captured=null,receipt=null;
const originalDraw=draw;
draw=function(){const out=originalDraw();if(['live','flight','yac'].includes(phase))active.add(performanceBackend());
 if(auditAt!==null&&!auditReady&&phase==='live'&&!physicsPending&&t>=auditAt){auditReady=true;t=auditAt;playbackStamp=performance.now()+100000;captured=structuredClone(simulationInput());originalDraw();queueMicrotask(()=>cancelAnimationFrame(raf));}return out;};
window.setupPick=async()=>{
 await loadCalibration();await requestRosters();const club=ensureRoster(makeCamp('dynasty',1,[],'MIA'));campaigns.dynasty=club;beginCampaign('dynasty');club.coachRole='both';restoreCampaign();
 camp.next={spot:2,down:1,need:10,n:22};camp.pending=false;restoreCampaign();settlePreShift();preShift=null;
 return {team:camp.team,mode,spot:s[3],scheme:s[5],id:scenarioInfo.id};
};
window.baselineScreenFixture=()=>{callSpecialPass('screen');settlePreShift();preShift=null;};
window.armPick=at=>{auditAt=at;auditReady=false;active.clear();};
window.releasePick=()=>{playbackStamp=performance.now();};
const originalContinuation=applyContinuation;
applyContinuation=function(event,kind){
 if(kind==='return'&&event.result==='INTERCEPTION'){
  const ready=continuation?.event===event&&continuation.kind===kind?continuation.result:null,a=runInterception({...event}),b=runInterception({...event});
  const fields=r=>({pickSixAtCatch:r?.pickSixAtCatch??false,catchAt:r?.catchAt,end:r?.end,returnYards:r?.returnYards,returnTD:!!r?.returnTD,deadReason:r?.deadReason,frames:r?.runFrames});
  receipt={workerReady:!!ready,workerSame:!!ready&&JSON.stringify(fields(ready))===JSON.stringify(fields(a)),fallbackRepeat:JSON.stringify(fields(a))===JSON.stringify(fields(b))};
 }
 return originalContinuation(event,kind);
};
window.pickAudit=()=>{
 const e=record,f=e?.runFrames?.[0],actor=f?.runner,ball=e?.pickPoint;let anchor=null;
 if(e?.pickSixAtCatch){const at=e.catchAt-e.release,expected=screenBall(e,at),orig=drawFootball;let drawn=null;
  try{drawFootball=(x,y)=>{drawn={x,y}};drawCarriedFootball(e,e.end,sampleRunner(e,e.end));}finally{drawFootball=orig;}
  anchor={expected:{x:expected.x,y:expected.y},drawn,error:drawn?Math.hypot(drawn.x-expected.x,drawn.y-expected.y):null};
 }
 return {phase,t,release,pick,ready:auditReady,settled:!preShift,style:passStyle,seed:seedPlay,backend:performanceBackend(),mesh:lastLive3DMesh,skinnedTeam:engine2PreviewGPU?.batch?.skinnedTeam===true,active:[...active],input:captured,receipt,
 record:e&&{result:e.result,deadReason:e.deadReason,returnTD:!!e.returnTD,pickSixAtCatch:!!e.pickSixAtCatch,returnYards:e.returnYards,catchAt:e.catchAt,end:e.end,release:e.release,i:e.i,type:e.type,ball,actor,contact:e.passContact,frames:e.runFrames?.length,epa:e.epa?.value,clock:e.clockDetail,anchor,score:e.score},
 camp:camp&&{week:camp.week,next:camp.next,points:camp.points,defPoints:camp.defPoints,stats:camp.gameStats},stats:structuredClone(sessionStats),rating:gameRating(sessionStats)};
};
"""
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
 for w in map(int,os.getenv('PG_WIDTHS','320,390').split(',')):
  rows={}
  for label,src in [('baseline',old),('candidate',root)]:
   raw=(src/'index.html').read_text();idx=raw.rindex('})();');html=raw[:idx]+hook+raw[idx:]
   ctx=b.new_context(viewport={'width':w,'height':658 if w==320 else 844},is_mobile=True,has_touch=True,device_scale_factor=2,service_workers='block')
   def route(q):
    if not q.request.url.startswith(base):return q.abort()
    f=urlsplit(q.request.url[len(base):]).path or 'index.html'
    try:q.fulfill(body=html if f=='index.html' else (src/f).read_bytes(),content_type=mimetypes.guess_type(f)[0] or 'application/octet-stream')
    except OSError:q.abort()
   ctx.route('**/*',route);p=ctx.new_page();err=[];p.on('pageerror',lambda e:err.append(str(e)));p.clock.set_fixed_time(datetime(2026,12,24,20,tzinfo=timezone.utc))
   p.goto(base+('?engine2=1&engine2surface=shared&engine2mesh=resident&engine2asset=skinnedteam' if w==390 else ''),wait_until='domcontentloaded')
   setup=p.evaluate('setupPick()');assert setup['team']=='MIA' and setup['spot']==2 and setup['scheme']=='Cover 1',setup
   button=lambda n:p.get_by_role('button',name=n,exact=True)
   p.wait_for_function("pickAudit().phase==='pre'&&pickAudit().settled")
   if label=='candidate':
    button('CALL PASS').tap();button('RB SCREEN').tap()
   else:
    # The old Coach menu did not expose the existing screen. Fixture-only
    # invocation uses the unmodified previous game resolver, then real
    # SNAP / receiver / pass type touch controls are used in both arms.
    assert button('RB SCREEN').count()==0
    p.evaluate('baselineScreenFixture()')
   p.wait_for_function("pickAudit().settled&&pickAudit().style==='screen'")
   if w==390:p.wait_for_function("pickAudit().skinnedTeam&&pickAudit().backend==='gpu-engine2-preview'",timeout=30000)
   p.evaluate('armPick',1.25);button('SNAP BALL').tap()
   p.wait_for_function("pickAudit().ready&&pickAudit().phase==='live'",timeout=30000)
   p.locator('#vtargets [data-receiver="4"]').tap();p.wait_for_function("pickAudit().phase==='choose'");assert p.evaluate('pickAudit().release')==1.25
   p.locator('#vactions [data-pass-style=lob]').tap();p.evaluate('releasePick()')
   button('TEACH TAPE').wait_for(timeout=45000)
   r=p.evaluate('pickAudit()');e=r['record'];assert r['phase']=='post' and e['result']=='INTERCEPTION' and e['i']==4 and e['type']=='lob',r
   assert e['ball']['z']<=-2<e['actor']['z'] and e['contact']['kind']=='pick',e
   assert r['receipt']=={'workerReady':True,'workerSame':True,'fallbackRepeat':True},r['receipt']
   if w==390:assert r['skinnedTeam'] and r['mesh']=='GPU-resident skinned team',r
   if label=='candidate':
    assert e['returnTD'] and e['pickSixAtCatch'] and e['deadReason']=='PICK SIX' and e['end']==e['catchAt'] and e['frames']==1 and e['returnYards']==0 and e['anchor']['error']<1e-8,e
   else:assert not e['returnTD'] and e['deadReason']=='TACKLED',e
   assert isinstance(e['epa'],(float,int)),e
   button('Compare every throw').tap();assert p.get_by_role('region',name='Every throw at your release').locator('button[data-pass-type]').count()==15
   button('BACK TO GRADE').tap();assert p.evaluate('pickAudit()')['record']==e
   assert not err,err
   rows[label]=r;print(json.dumps({'width':w,'label':label,'record':e,'mesh':r['mesh'],'campaign':r['camp'],'receipt':r['receipt'],'active':r['active']}),flush=True)
   ctx.close()
  a,z=rows['baseline'],rows['candidate'];assert a['input']==z['input'];assert a['record']['ball']==z['record']['ball'] and a['record']['actor']==z['record']['actor'] and a['record']['catchAt']==z['record']['catchAt']
  assert a['camp']['defPoints']==z['camp']['defPoints']==7 and a['record']['clock']['opponentSnaps']==1 and z['record']['clock']['opponentSnaps']==0 and z['record']['clock']['possession']=='kickoff',(a['camp'],z['camp'])
  assert z['camp']['next']['seconds']-a['camp']['next']['seconds']==a['record']['clock']['opponent'] and z['record']['epa']<a['record']['epa'] and z['record']['score']==a['record']['score']
  assert z['stats']['picks']==a['stats']['picks']==1
  (out/f'touch-{w}.json').write_text(json.dumps(rows))
 b.close()
