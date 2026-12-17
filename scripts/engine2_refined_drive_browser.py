import os,json,mimetypes,sys
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
base='https://pab55.github.io/Pocket-General-/'
src=Path(os.environ.get('PG_REPO_ROOT',Path(__file__).resolve().parents[1])).resolve()
hook="""
let step=null,rollDone=false,passDone=false,snapMarks=[],lastTrial=0,seen=new Set();
const d0=draw;
draw=function(){try{return d0();}finally{
 if(['live','flight','yac','scramble'].includes(phase)){
  seen.add(performanceBackend());
  snapMarks.push({at:t,phase,wall:performance.now(),backend:performanceBackend()});
 }
 if(phase==='live'&&step==='roll'&&!rollDone&&t>=.65){
  rollDone=true;queueMicrotask(()=>{if(phase==='live'){t=.65;playbackStamp=performance.now()+1000;const roll=document.querySelector('#vactions button[aria-label="Roll right"]');roll?.click();}});
 }
 if(phase==='live'&&!passDone&&((step==='pass'&&t>=1.30)||(step==='roll'&&extended&&side===1&&t>=1.44))){
  passDone=true;queueMicrotask(()=>{if(phase==='live'){
   t=step==='roll'?1.44:1.30;playbackStamp=performance.now()+1000;choose(1);playbackStamp=performance.now()+1000;const btn=document.querySelector('#vadjust [data-trajectory=touch], #vactions [data-pass-style=touch]');btn?.click();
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
arms=sys.argv[2:] or ['copy','shared']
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
  p.goto(base+'?drive3d=1&engine2surface='+surface+('&engine2motion=classic' if arm=='classic' else ''),wait_until='domcontentloaded')
  p.wait_for_function("drivePhase().phase==='pre'&&drivePhase().mode==='coach'"+("&&drivePhase().backend==='gpu-engine2-preview'" if arm!='regular' else ''),timeout=18000)
  assert p.get_by_role('region',name='Engine 2.0 drive comparison').is_visible()
  assert p.locator('#vcoachrole').input_value()=='both'
  p.locator('#vgamesettings summary').first.tap()
  p.locator('#vliveui').select_option('full')
  p.locator('#vgamesettings summary').first.tap()
  p.evaluate('PGPerf.reset()')
  lifetime_before=p.evaluate('driveStored()')
  results=[]
  for i in range(12):
   p.wait_for_function("drivePhase().phase==='pre'&&drivePhase().settled",timeout=10000)
   st=status(p);label=['run','pass','roll'][i] if i<3 else 'hold'
   p.evaluate('s=>setDriveStep(s)',label)
   if label=='run':
    button(p,'RUN BALL').tap()
    for name in ['ZONE','INSIDE ZONE','RIGHT']:action(p,name).tap()
   else:button(p,'SNAP BALL').tap()
   if arm=='lose' and i==1:
    p.wait_for_function("drivePhase().phase==='live'&&drivePhase().backend==='gpu-engine2-preview'",timeout=10000)
    p.evaluate('drop3DContext()')
   button(p,'TEACH TAPE').wait_for(timeout=25000)
   o=status(p);assert o['record'] and o['snaps']==i+1,o
   assert isinstance(o['record']['epa'],(int,float)),o
   if i<3:assert o['record']['result']=='HANDOFF' if label=='run' else abs((o['record']['release'] or -1)-(1.44 if label=='roll' else 1.30))<1e-8,(label,o)
   if arm not in ['regular','lose']:assert 'gpu-engine2-preview' in o['seen'],o
   if arm=='lose' and i>=1:assert o['backend']!='gpu-engine2-preview',o
   print(json.dumps({'event':'snap','engine':engine,'arm':arm,'size':[w,h],'before':{k:st[k] for k in ['spot','down','need','scenario','coverage','seed']},'kind':label,'after':o}),flush=True)
   results.append(o)
   if i in [0,1]:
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
  assert len(results)>=3 and results[-1]['done'] and not errors,(len(results),errors)
  assert results[-1]['rush']==1 and results[-1]['attempts']>=2,results[-1]
  print(json.dumps({'event':'complete','engine':engine,'arm':arm,'size':[w,h],'snaps':len(results),'terminal':results[-1]['record'],'films':['run','15 passes']}),flush=True)
  c.close()
 b.close()
