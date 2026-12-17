"""Research-only frame-dispatch control, not an iPhone benchmark.
PG_QUIET=1 python scripts/snap_frame_dispatch_audit.py webkit direct nodraw nofilm field-visible
Requires an installed Playwright browser. The nodraw arm deliberately skips
render submission for the first 350 ms of simulation in each snap.
"""
import os,json,mimetypes,sys
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
base='https://pab55.github.io/Pocket-General-/'
src=Path(os.environ.get('PG_REPO_ROOT',Path(__file__).resolve().parents[1])).resolve()
hook="""
let step=null,rollDone=false,passDone=false,snapMarks=[],lastTrial=0,seen=new Set();
window.phaseOnly=()=>phase;let gaps=[],lastFrame=null,trail=[];
const perfRecord=PGPerf.record;
PGPerf.record=function(name,ms){if(['physicsWait','simulation','workerCommit','referenceWorker','grade','postPlay'].includes(name))trail.push({name,ms,wall:performance.now(),phase,t});return perfRecord(name,ms);};
const af=requestAnimationFrame;
window.requestAnimationFrame=cb=>af.call(window,rafTime=>{
 const now=performance.now(),before={phase,t,now,frame:rafTime,backend:performanceBackend()};
 const previous=lastFrame;
 cb(rafTime);
 if(['live','flight','yac','scramble'].includes(before.phase)){
  if(previous?.phase===before.phase&&before.frame-previous.frame>45)
   gaps.push({gap:before.frame-previous.frame,before,previous,early:now-rafTime,callback:performance.now()-now});
  lastFrame={...before,callback:performance.now()-now};
 }else lastFrame=null;
});
let timerGaps=[],priorTimer=null;
setInterval(()=>{
 const now=performance.now(),current={now,phase,t};
 if(phase==='live'&&priorTimer?.phase==='live'&&now-priorTimer.now>50)timerGaps.push({gap:now-priorTimer.now,current,previous:priorTimer});
 priorTimer=current;
},25);
window.traceStalls=()=>({gaps,trail,timerGaps});
const natural=new URLSearchParams(location.search).has('naturalInput');
if(new URLSearchParams(location.search).has('noReferenceTrace'))startReferenceRequest=()=>{};
const skipStartupDraw=new URLSearchParams(location.search).has('skipStartupDraw'); const rawDraw=draw; const d0=()=>{if(skipStartupDraw&&phase==='live'&&t<.35)return;return rawDraw();};
draw=function(){try{return d0();}finally{
 if(['live','flight','yac','scramble'].includes(phase)){
  seen.add(performanceBackend());
  snapMarks.push({at:t,phase,wall:performance.now(),backend:performanceBackend()});
 }
 if(phase==='live'&&step==='roll'&&!rollDone&&t>=.65){
  rollDone=true;queueMicrotask(()=>{if(phase==='live'){if(!natural){t=.65;playbackStamp=performance.now()+1000;}const roll=document.querySelector('#vactions button[aria-label="Roll right"]');roll?.click();}});
 }
 if(phase==='live'&&!passDone&&((step==='pass'&&t>=1.30)||(step==='roll'&&extended&&side===1&&t>=1.44))){
  passDone=true;queueMicrotask(()=>{if(phase==='live'){
   if(!natural){t=step==='roll'?1.44:1.30;playbackStamp=performance.now()+1000;}choose(1);if(!natural)playbackStamp=performance.now()+1000;const btn=document.querySelector('#vadjust [data-trajectory=touch], #vactions [data-pass-style=touch]');btn?.click();
  }});
 }
 if(phase==='live'&&step==='hold'&&!passDone&&t>=1.05){
  passDone=true;queueMicrotask(()=>{if(phase==='live'){t=Math.max(t,limit-.02);advancePlayback(performance.now());}});
 }
}};
window.drivePhase=()=>({phase,mode,t,n,release,settled:!preShift,spot:driveSpot,down:driveDown,need:driveNeed,done:driveDone,backend:performanceBackend(),stats:window.PGPerf.snapshot(),scenario:s?.[0],coverage:s?.[5],seed:seedPlay,extended,side,snaps:sessionStats.snaps,attempts:sessionStats.attempts,rush:sessionStats.rushAtt,record:record&&{i:record.i,result:record.result,gain:record.gain,epa:record.epa?.value,release:record.release,run:record.runConcept,end:record.end},seen:[...seen],marks:snapMarks.length,body:engine2PreviewGPU?.batch?.stats?.triangles??null});
window.setDriveStep=(k)=>{step=k;rollDone=false;passDone=false;snapMarks=[];seen=new Set();};
window.driveStored=()=>[STATKEY,USED_KEY,'pg-private-history'].map(k=>localStorage.getItem(k));
window.drop3DContext=()=>engine2PreviewGPU.canvas.getContext('webgl').getExtension('WEBGL_lose_context').loseContext();
"""
raw=(src/'index.html').read_text();i=raw.rindex('})();');html=raw[:i]+hook+raw[i:]
def button(p,label):return p.locator('#vactions').get_by_role('button',name=label,exact=True)
def action(p,label):return p.locator('#vadjust').get_by_role('button',name=label,exact=True)
def status(p):return p.evaluate('drivePhase()')
arms=sys.argv[2:] or ['direct','nodraw','nofilm','field-visible']
engine=sys.argv[1] if len(sys.argv)>1 else 'chromium'
with sync_playwright() as pw:
 browser=getattr(pw,engine)
 if engine=='chromium':b=browser.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 else:b=browser.launch()
 for arm in arms:
  w=int(os.environ.get('PG_WIDTH','390')); h=844 if w==390 else 658
  c=b.new_context(viewport={'width':w,'height':h},device_scale_factor=2,is_mobile=True,has_touch=True,service_workers='block')
  def route(r):
   if not r.request.url.startswith(base):return r.abort()
   name=urlsplit(r.request.url[len(base):]).path or 'index.html'
   try:r.fulfill(status=200,body=html if name=='index.html' else (src/name).read_bytes(),content_type=mimetypes.guess_type(name)[0] or 'application/octet-stream')
   except OSError:r.abort()
  c.route('**/*',route)
  p=c.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
  surface='shared' if arm in ['lose','classic','motion'] else arm
  p.goto(base+'?drive3d=1&engine2surface='+surface+('&naturalInput' if arm in ['natural','noref','regular-natural','direct','nodraw','timer','nofilm','field-visible'] else '')+('&noReferenceTrace' if arm=='noref' else '')+('&skipStartupDraw' if arm=='nodraw' else '')+('&engine2motion=classic' if arm=='classic' else ''),wait_until='domcontentloaded')
  p.wait_for_function("drivePhase().phase==='pre'&&drivePhase().mode==='coach'"+("&&drivePhase().backend==='gpu-engine2-preview'" if arm not in ['regular','regular-natural'] else ''),timeout=18000)
  assert p.get_by_role('region',name='Engine 2.0 drive comparison').is_visible()
  assert p.locator('#vcoachrole').input_value()=='both'
  p.locator('#vgamesettings summary').first.tap()
  p.locator('#vliveui').select_option('full')
  p.locator('#vgamesettings summary').first.tap()
  p.evaluate('PGPerf.reset()')
  lifetime_before=p.evaluate('driveStored()')
  results=[]
  for i in range(2):
   p.wait_for_function("drivePhase().phase==='pre'&&drivePhase().settled",timeout=10000)
   st=status(p);label=['run','pass','roll'][i] if i<3 else 'hold'
   p.evaluate('s=>setDriveStep(s)',label)
   if label=='run':
    button(p,'RUN BALL').tap()
    for name in ['ZONE','INSIDE ZONE','RIGHT']:action(p,name).tap()
   elif arm=='field-visible':
    p.evaluate("document.querySelector('#vfield').scrollIntoView({block:'center',behavior:'instant'})")
    p.wait_for_timeout(180)
    p.evaluate("[...document.querySelectorAll('#vactions button')].find(b=>b.textContent==='SNAP BALL').click()")
   elif arm in ['direct','nodraw','nofilm']:p.evaluate("[...document.querySelectorAll('#vactions button')].find(b=>b.textContent==='SNAP BALL').click()")
   else:button(p,'SNAP BALL').tap()
   if arm=='lose' and i==1:
    p.wait_for_function("drivePhase().phase==='live'&&drivePhase().backend==='gpu-engine2-preview'",timeout=10000)
    p.evaluate('drop3DContext()')
   if os.environ.get('PG_QUIET'):
    p.evaluate("""()=>new Promise((resolve,reject)=>{
      let left=160;const check=()=>{if(phaseOnly()==='post')resolve();else if(!left--)reject(Error('no post'));else setTimeout(check,80);};check();
    })""")
   else:button(p,'TEACH TAPE').wait_for(timeout=25000)
   o=status(p);assert o['record'] and o['snaps']==i+1,o
   assert isinstance(o['record']['epa'],(int,float)),o
   if i<3 and arm not in ['natural','noref','regular-natural','direct','nodraw','timer','nofilm','field-visible']:assert o['record']['result']=='HANDOFF' if label=='run' else abs((o['record']['release'] or -1)-(1.44 if label=='roll' else 1.30))<1e-8,(label,o)
   if arm not in ['regular','lose','regular-natural']:assert 'gpu-engine2-preview' in o['seen'],o
   if arm=='lose' and i>=1:assert o['backend']!='gpu-engine2-preview',o
   print(json.dumps({'event':'snap','engine':engine,'arm':arm,'size':[w,h],'before':{k:st[k] for k in ['spot','down','need','scenario','coverage','seed']},'kind':label,'after':o}),flush=True)
   results.append(o)
   if i in [0,1] and not (arm=='nofilm' and i==0):
    button(p,'TEACH TAPE').tap()
    for k in range(3):p.locator('#vtapenext').tap()
    p.locator('#vtapeadvanced').tap()
    if i==0:assert 'RUN EXECUTION' in p.locator('#vfilmnotes').inner_text()
    else:assert p.get_by_role('region',name='Every throw at your release').locator('button[data-pass-type]').count()==15
    button(p,'BACK TO GRADE').tap()
   if o['done']:
    button(p,'RESULTS').tap()
    assert status(p)['phase']=='done'
    break
   button(p,'NEXT SNAP').tap()
  assert p.evaluate('driveStored()')==lifetime_before, 'preview must not write ordinary lifetime or play history'
  assert len(results)==2 and not errors,(len(results),errors)
  assert results[-1]['rush']==1 and results[-1]['attempts']==1,results[-1]
  print(json.dumps({'event':'complete','engine':engine,'arm':arm,'size':[w,h],'snaps':len(results),'terminal':results[-1]['record'],'films':['15 passes'] if arm=='nofilm' else ['run','15 passes'],'fieldBounds':p.locator('#vfield').bounding_box(),'trace':p.evaluate('traceStalls()')}),flush=True)
  c.close()
 b.close()
