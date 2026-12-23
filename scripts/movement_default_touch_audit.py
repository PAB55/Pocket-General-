"""Normal Daily Five default vs explicit legacy flags, at two phone widths."""
import json,os,sys,mimetypes
from datetime import datetime, timezone
from urllib.parse import urlsplit
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
base='https://pab55.github.io/Pocket-General-/'
hook="""
let testRoll=false,rolled=false,thrown=false,errors=[],usedWorker=false;
const requestOrig=requestTrajectory;
requestTrajectory=function(input,accept,fail,job){
 return requestOrig(input,(result,ms)=>{if(input.scenarioInfo?.smoothRollout===true)usedWorker=true;return accept(result,ms);},fail,job);
};
window.armDefaults=roll=>{testRoll=roll;rolled=thrown=usedWorker=false;errors=[];};
window.motionDefaults=()=>({phase,settled:!preShift,errors,enabled:tacticalMotionPreview,track:!!tacticalTrack,
 smooth:scenarioInfo?.smoothRollout===true,worker:usedWorker,drive:engine2DriveSession(),evidence:throwEvidence?.input?.scenarioInfo?.smoothRollout===true,
 result:record&&{i:record.i,type:record.type,release:record.release,result:record.result,gain:record.gain,end:record.end,epa:record.epa?.value,seed:seedPlay,concept:s[0],cover:s[5],roll:record.rollVisual||null},backend:performanceBackend(),pacing:window.PGPerf.snapshot().backends});
const originalDraw=draw;
draw=function(){
 const r=originalDraw();
 if(phase!=='live'||physicsPending)return r;
 if(testRoll&&!rolled&&t>=.48){
  rolled=true;queueMicrotask(()=>{try{if(phase==='live'){t=.48;extend(1);}}catch(e){errors.push(String(e));}});return r;
 }
 if(!thrown&&(!testRoll||extended)&&t>=.95){
  thrown=true;queueMicrotask(()=>{try{if(phase!=='live')return;t=.95;playbackStamp=performance.now()+1000;
   const recv=[1,0,2,3,4].find(i=>availableReceiver(i,t));
   if(recv===undefined)throw Error('No eligible receiver');
   choose(recv);
   const selector=phase==='choose'?'#vactions [data-pass-style="touch"]':'#vadjust [data-trajectory="touch"]';
   const ctl=document.querySelector(selector);if(!ctl)throw Error('No touch button at '+phase);ctl.click();
  }catch(e){errors.push(String(e));}});
 }
 return r;
};
"""
raw=(root/'index.html').read_text();i=raw.rindex('})();');html=raw[:i]+hook+raw[i:]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 results={}
 for width in [320,390]:
  for fallback in [True,False]:
   c=b.new_context(viewport={'width':width,'height':658 if width==320 else 844},is_mobile=True,has_touch=True,device_scale_factor=2,service_workers='block')
   def route(q):
    if not q.request.url.startswith(base):return q.abort()
    name=urlsplit(q.request.url[len(base):]).path or 'index.html'
    try:q.fulfill(body=html if name=='index.html' else (root/name).read_bytes(),content_type=mimetypes.guess_type(name)[0] or 'application/octet-stream')
    except OSError:q.abort()
   c.route('**/*',route);p=c.new_page();errs=[];p.on('pageerror',lambda e:errs.append(str(e)))
   p.clock.set_fixed_time(datetime(2026,12,23,20,tzinfo=timezone.utc))
   p.goto(base+('?motion2=0&smoothroll=0' if fallback else ''),wait_until='domcontentloaded')
   p.locator('#navdaily').tap()
   rows=[]
   for j,roll in enumerate([False,True,False,True,False]):
    p.wait_for_function("motionDefaults().phase==='pre'&&motionDefaults().settled")
    p.evaluate('armDefaults',roll)
    p.get_by_role('button',name='SNAP BALL',exact=True).tap()
    p.wait_for_function("motionDefaults().phase==='post'||motionDefaults().errors.length>0",timeout=35000)
    row=p.evaluate('motionDefaults()');assert not row['errors'] and not errs,(row,errs)
    assert row['enabled']==(not fallback) and row['track']==(not fallback) and row['drive']==False,row
    assert row['backend']=='gpu-field',row
    assert row['smooth']==(roll and not fallback) and row['evidence']==(roll and not fallback),row
    if roll and not fallback:assert row['worker'],row
    assert row['result']['release']==.95 and isinstance(row['result']['epa'],(int,float)),row
    assert bool(row['result']['roll'])==roll,row
    rows.append(row)
    # The replay entry point must preserve the recorded throw.
    p.get_by_role('button',name='Compare every throw',exact=True).tap()
    assert p.locator('#vscrub').is_visible()
    p.get_by_role('button',name='BACK TO GRADE',exact=True).tap()
    assert p.evaluate('motionDefaults().result')==row['result']
    print(json.dumps({'width':width,'legacy':fallback,'snap':j+1,'roll':roll,'result':row['result'],'smooth':row['smooth'],'worker':row['worker'],'backend':row['backend']}),flush=True)
    if j<4:p.get_by_role('button',name='NEXT SNAP',exact=True).tap()
   assert p.evaluate('document.documentElement.scrollWidth<=innerWidth') and not errs,errs
   results[(width,fallback)]=rows;c.close()
  for i in [0,2,4]:
   assert results[(width,True)][i]['result']==results[(width,False)][i]['result'],(width,i,results[(width,True)][i],results[(width,False)][i])
 b.close()
 print('20 actual Daily Five snaps; all 6 pocket controls exact, default rollout worker and legacy flags verified.',flush=True)
