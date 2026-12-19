"""Inspect matched 3D contact frames and simulate loss of the shared WebGL context."""
import json, mimetypes, os, statistics, sys
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[1]
base='https://pab55.github.io/Pocket-General-/'
raw=(root/'index.html').read_text()
i=raw.rindex('})();')
hook="""
let task=null,used=false,moved=false,hooked=false,trace=[],last=null,renderFrames=0;
let seenPairs=0,unpaired=0,lost=false,fallbackFrames=0,lastContact=null;
window.inspectContact=(mode,at)=>{
 cancelAnimationFrame(raf);replay=false;filmAlt=null;phase=mode;flight=mode==='yac'?record:null;
 t=Math.min(at,record.end);draw();
 return {at:t,pairs:lastContact?.pairs,oneSided:lastContact?.oneSided,backend:performanceBackend()};
};
window.restoreContact=()=>{phase='post';t=record.end;flight=null;postPlayActions(record);draw();};
const nativePreview=paintEngine2Preview,nativeDraw=draw;
paintEngine2Preview=function(...args){
 if(!hooked&&window.PGEngine2LivePreview){
  const original=window.PGEngine2LivePreview.frame;
  window.PGEngine2LivePreview.frame=function(...args){
   const result=original(...args);
   if(result&&task==='run'&&phase==='yac'){
    const {kind,partner}=result.contact;
    let pairs=0,oneSided=0;
    for(let j=0;j<kind.length;j++)if(kind[j]===1){
     const p=partner[j];
     if(p>=0&&kind[p]===1&&partner[p]===j){if(j<p){seenPairs++;pairs++;}}
     else{unpaired++;oneSided++;}
    }
    lastContact={pairs,oneSided};
   }
   return result;
  };hooked=true;
 }
 return nativePreview(...args);
};
draw=function(){
 const ret=nativeDraw();
 if(FORCE_CONTEXT_LOSS&&!lost&&task==='run'&&phase==='yac'&&engine2FrameActive){
  const gl=gpuLayers.canvas.getContext('webgl'),ext=gl?.getExtension('WEBGL_lose_context');
  if(!ext)throw Error('Context loss extension unavailable');
  lost=true;ext.loseContext();
 }
 if(lost&&!engine2FrameActive&&['yac','live','flight'].includes(phase))fallbackFrames++;
 if(['live','flight','yac','scramble'].includes(phase)&&!physicsPending){
  const now=performance.now();
  if(last&&last.phase===phase&&engine2FrameActive)trace.push(now-last.now);
  last={phase,now};
  if(engine2FrameActive)renderFrames++;
 }else last=null;
 if(task==='roll'&&!moved&&phase==='live'&&t>=.56&&!physicsPending){
  moved=true;queueMicrotask(()=>{if(phase!=='live')return;t=.56;extend(1);});
 }
 if((task==='pass'||task==='roll'&&moved)&&!used&&phase==='live'&&t>=.98&&!physicsPending){
  used=true;queueMicrotask(()=>{if(phase!=='live')return;t=.98;playbackStamp=performance.now()+1000;
   choose(1);releaseSelected('touch');});
 }
 return ret;
};
window.armDriveAudit=mode=>{
 task=mode;used=false;moved=false;trace=[];last=null;renderFrames=0;seenPairs=0;unpaired=0;
 if(task==='run')callRunBall('INSIDE ZONE',1);
};
window.driveAudit=()=>({phase,settled:!preShift,renderer:engine2FrameActive,trace,renderFrames,seenPairs,unpaired,
 lost,fallbackFrames,backend:performanceBackend(),record:record&&{result:record.result,gain:record.gain,release:record.release,roll:record.rollVisual??null,
 epa:record.epa?.value,rating:$('vpassrating').textContent},snaps:sessionStats.snaps,
 saves:Object.fromEntries(Object.keys(localStorage).sort().map(k=>[k,localStorage.getItem(k)]))});
"""
source=raw[:i]+hook+raw[i:]
def run(browser, width, arm):
 source_for_arm=source.replace('FORCE_CONTEXT_LOSS','true' if arm==2 else 'false')
 context=browser.new_context(viewport={'width':width,'height':844 if width==390 else 658},
  device_scale_factor=3,has_touch=True,is_mobile=True,service_workers='block')
 requests=[]
 def route(r):
  u=r.request.url
  if not u.startswith(base):return r.abort()
  f=urlsplit(u[len(base):]).path or 'index.html';requests.append(f)
  if f.endswith(('.json','.csv','.gz')):return r.abort()
  try:r.fulfill(status=200,body=source_for_arm if f=='index.html' else (root/f).read_bytes(),
    content_type=mimetypes.guess_type(f)[0] or 'application/octet-stream')
  except OSError:r.abort()
 context.route('**/*',route)
 p=context.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
 p.goto(base+'?drive3d=1'+('&engine2contact=paired' if arm else ''),wait_until='domcontentloaded')
 p.wait_for_function('driveAudit().renderer&&driveAudit().phase==="pre"')
 report=[]
 for j,mode in enumerate(('run','pass')):
  p.wait_for_function('driveAudit().settled&&driveAudit().phase==="pre"')
  p.evaluate('armDriveAudit',mode)
  if mode!='run':p.get_by_role('button',name='SNAP BALL',exact=True).tap()
  p.wait_for_function('driveAudit().phase==="post"',timeout=45000)
  row=p.evaluate('driveAudit()')
  assert isinstance(row['record']['epa'],(float,int)),row
  if arm==2:assert row['lost'] and row['fallbackFrames']>4 and not row['renderer'],row
  else:assert row['renderFrames']>4,row
  if mode=='run':assert row['record']['result']=='HANDOFF',row
  if mode=='run' and arm!=2:
   captures=[]
   for at in (.60,.80,1.0):
    snap=p.evaluate("at=>inspectContact('yac',at)",at)
    p.screenshot(path=f"{os.environ.get('AUDIT_DIR','/tmp')}/pg-contact-{width}-{arm}-{at}.png")
    captures.append(snap)
   print(json.dumps({'width':width,'arm':arm,'captures':captures}),file=sys.stderr,flush=True)
   p.evaluate('restoreContact()')
  if mode in ('pass','roll'):
   p.get_by_role('button',name='TEACH TAPE',exact=True).tap()
   p.wait_for_function('driveAudit().phase==="film"')
   p.locator('#vtapeadvanced').tap()
   assert p.locator('#vscrub').is_visible()
   p.get_by_role('button',name='BACK TO GRADE',exact=True).tap()
   assert p.evaluate('driveAudit().record')==row['record']
  report.append(row)
  if j<1:p.get_by_role('button',name='NEXT SNAP',exact=True).tap()
  print(json.dumps({'width':width,'arm':arm,'snap':mode,'result':row['record']['result']}),file=sys.stderr,flush=True)
 assert not errors,errors
 context.close()
 return report

with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],
  args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 for width in (int(sys.argv[1]),) if len(sys.argv)>1 else (390,320):
  arms=[run(b,width,arm) for arm in (0,1,2)]
  signature=lambda a:[(r['record'],r['snaps'],r['saves']) for r in a]
  assert signature(arms[0])==signature(arms[1])==signature(arms[2]),[signature(a) for a in arms]
  print(json.dumps({'width':width,'records':[r['record'] for r in arms[0]],
                    'fallbackFrames':arms[2][-1]['fallbackFrames'],'fallbackBackend':arms[2][-1]['backend']}),flush=True)
 b.close()
