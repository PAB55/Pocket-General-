"""Compare exact real-worker rollout outcomes and log reported trajectory CPU time."""
import json,mimetypes,os,sys
from datetime import datetime,timezone
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

base='https://pab55.github.io/Pocket-General-/'
hook="""
// Use the actual trajectory worker and time the first draw that changes QB position.
let sent=false,rolled=false,probe=null,rollRep=false;
const drawOriginal=draw,resumeOriginal=resumePlayback;
const requestOriginal=requestTrajectory;
requestTrajectory=function(input,accept,fail,job){
 const measure=probe&&phase==='live'&&extended&&physicsPending&&!job?probe:null;
 return requestOriginal(input,(result,ms)=>{if(measure)measure.workerMs=ms;return accept(result,ms);},fail,job);
};

window.rollTrace=(event,value=null)=>{
 if(probe&&phase==='live'&&extended&&physicsPending&&probe.ready==null)
  (probe.events??=[]).push([event,performance.now()-probe.tap,value]);
};
resumePlayback=function(...args){
 if(probe&&extended&&!physicsPending&&phase==='live'&&probe.ready==null)probe.ready=performance.now();
 return resumeOriginal(...args);
};
draw=function(){
 const ret=drawOriginal();
 if(probe?.ready!=null&&phase==='live'&&!physicsPending&&probe.firstMove==null){
  probe.draws++;
  if(Math.abs(visualQB(t).x-probe.x)>.0001)probe.firstMove=performance.now();
 }
 if(rollRep&&!rolled&&phase==='live'&&t>=.55){
  rolled=true;
  queueMicrotask(()=>{if(phase!=='live')return;t=.55;
   probe={tap:performance.now(),ready:null,firstMove:null,x:visualQB(t).x,draws:0};
   [...document.querySelectorAll('#vactions button')].find(b=>b.textContent==='EXTEND PLAY')?.click();});
 }
 if(phase==='live'&&!sent&&t>=.95){
  sent=true;queueMicrotask(()=>{if(phase!=='live')return;t=.95;playbackStamp=performance.now()+1000;
  choose(1);document.querySelector('#vactions [data-pass-style=touch]')?.click();});
 }
 return ret;
};
window.armMotionAudit=(roll)=>{sent=false;rolled=false;probe=null;rollRep=roll;};
window.motionAudit=()=>{
 const e=record;
 const stats=JSON.parse(JSON.stringify(sessionStats));
 return {phase,settled:!preShift,probe,roll:e?.rollVisual??null,physics:{scenario:s[0],cover:s[5],seed:seedPlay,
  result:e?.result,reason:e?.deadReason,gain:e?.gain,release:e?.release,grade:e?.score,
  epa:e?.epa?.value,stats,rating:$('vpassrating').textContent}};
};
"""
engine=sys.argv[1]
mode=sys.argv[3] if len(sys.argv)>3 else 'worker'
assert mode in ('worker','sync','baseline')
if mode=='sync':hook='requestTrajectory=()=>false;startReferenceRequest=()=>{};\n'+hook

width,height=(320,658) if engine=='webkit' else (390,844)
with sync_playwright() as pw:
 b=pw.webkit.launch() if engine=='webkit' else pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],
  args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 all_rows=[]
 for src in (Path(sys.argv[2]),Path(sys.argv[2]) if mode=='baseline' else Path(__file__).resolve().parents[1]):
  raw=(src/'index.html').read_text()
  def patch(a,b):
   global raw
   assert raw.count(a)==1,a
   raw=raw.replace(a,b)
  # Test-only marks in the real worker reply, decode, and fallback paths.
  patch("if(!pending)return;trajectoryPending.delete", "if(!pending){window.rollTrace?.('stale-reply',m.id);return;}window.rollTrace?.(m.ok?'worker-reply':'worker-reject',m.ok?m.computeMs:m.error);trajectoryPending.delete")
  patch("trajectoryWorker.onerror=()=>{let requests=", "trajectoryWorker.onerror=event=>{window.rollTrace?.('worker-error',event.message||null);let requests=")
  patch("trajectoryWorker.postMessage({id,input,job},job?[job.timeline.frames.buffer]:[]);return true;",
        "trajectoryWorker.postMessage({id,input,job},job?[job.timeline.frames.buffer]:[]);window.rollTrace?.('posted',id);return true;")
  patch("}catch{trajectoryPending.clear();trajectoryWorker?.terminate();trajectoryWorker=null;return false;}",
        "}catch(error){window.rollTrace?.('post-error',String(error));trajectoryPending.clear();trajectoryWorker?.terminate();trajectoryWorker=null;return false;}")
  patch("try{finish(fallback(),null);}catch(error)", "try{window.rollTrace?.('fallback-start');const result=fallback();window.rollTrace?.('fallback-end');finish(result,null);}catch(error)")
  patch("if(physicsPending!==state)return;trajectoryPending.clear();trajectoryWorker?.terminate();",
        "if(physicsPending!==state)return;window.rollTrace?.('timeout');trajectoryPending.clear();trajectoryWorker?.terminate();")
  patch("if(result)finish(result,ms);else fail();},fail,job))fail();",
        "window.rollTrace?.(result?'validated':'invalid-result',kind);if(result)finish(result,ms);else fail();},fail,job))fail();")
  i=raw.rindex('})();');html=raw[:i]+hook+raw[i:]
  c=b.new_context(viewport={'width':width,'height':height},is_mobile=True,has_touch=True,device_scale_factor=3,service_workers='block')
  def route(q):
   if not q.request.url.startswith(base):return q.abort()
   f=urlsplit(q.request.url[len(base):]).path or 'index.html'
   if f.endswith(('.json','.csv','.gz')):return q.abort()
   try:q.fulfill(status=200,body=html if f=='index.html' else (src/f).read_bytes(),content_type=mimetypes.guess_type(f)[0] or 'application/octet-stream')
   except OSError:q.abort()
  c.route('**/*',route)
  p=c.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
  p.clock.set_fixed_time(datetime(2026,12,17,23,0,tzinfo=timezone.utc))
  p.goto(base,wait_until='domcontentloaded')
  p.locator('#navdaily').tap()
  rows=[]
  for j in range(5):
   p.wait_for_function("motionAudit().phase==='pre'&&motionAudit().settled")
   p.evaluate('armMotionAudit(true)')
   p.get_by_role('button',name='SNAP BALL',exact=True).tap()
   p.get_by_role('button',name='TEACH TAPE',exact=True).wait_for(timeout=25000)
   row=p.evaluate('motionAudit()');rows.append(row)
   assert row['physics']['release']==.95 and isinstance(row['physics']['epa'],(int,float)),row
   p.get_by_role('button',name='RESULTS' if j==4 else 'NEXT SNAP',exact=True).tap()
  assert not errors,errors
  all_rows.append(rows);c.close()
 b.close()
before,after=all_rows
# Benchmark-derived grades vary on repeated baseline runs. Compare stable physical
# outcomes and recorded stats exactly, and report the separate grades without hiding them.
grade_keys={'points','first','optimal','benchmarkCount','benchmarkNear','benchmarkGap',
            'readPts','timingPts','passPts','eyePts','situationPts'}
def recorded(row):
 data=dict(row['physics']);data.pop('grade')
 data['stats']={k:v for k,v in data['stats'].items() if k not in grade_keys}
 return data
from statistics import median
for arm in (before,after):
 for row in arm:
  assert row['roll']['at']==.55 and row['probe']['ready'] is not None and row['probe']['firstMove'] is not None,row
def metrics(arm):
 return dict(tap_to_move=round(median(r['probe']['firstMove']-r['probe']['tap'] for r in arm),1),
             worker_compute=(round(median(r['probe']['workerMs'] for r in arm if 'workerMs' in r['probe']),1) if all('workerMs' in r['probe'] for r in arm) else None),
             simulation_ready=round(median(r['probe']['ready']-r['probe']['tap'] for r in arm),1),
             ready_to_move=round(median(r['probe']['firstMove']-r['probe']['ready'] for r in arm),1),
             draws=[r['probe']['draws'] for r in arm])
a,b=metrics(before),metrics(after)
same=[recorded(a)==recorded(b) and a['roll']==b['roll'] for a,b in zip(before,after)]
print(json.dumps(dict(mode=mode,engine=engine,same=same,old=a,new=b,
 traces=[[r['probe'].get('events',[]) for r in arm] for arm in (before,after)],
 records=[[(r['roll']['dir'],r['physics']['result'],r['physics']['epa']) for r in arm] for arm in (before,after)])),flush=True)
if mode in ('worker','sync'):
 assert all(same),(a,b)
 assert all(n in (1,2) for n in a['draws']+b['draws']),(a,b)
