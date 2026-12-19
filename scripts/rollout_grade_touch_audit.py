"""Compare actual and forced-fallback rollout timelines and grading in Daily Five."""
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
width,height=(320,658) if engine=='webkit' else (390,844)
with sync_playwright() as pw:
 b=pw.webkit.launch() if engine=='webkit' else pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],
  args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 all_rows=[]
 src=Path(__file__).resolve().parents[1]
 for arm in (0,1):
  raw=(src/'index.html').read_text()
  extra="""
let landedRolloutInput=null;
const dispatchOriginal=requestTrajectory;
requestTrajectory=function(input,accept,fail,job){
 if(probe&&phase==='live'&&extended&&physicsPending&&!job){
  landedRolloutInput=input;
  if(FORCE_TRAJECTORY_FALLBACK)return false;
 }
 return dispatchOriginal(input,accept,fail,job);
};
const originalAudit=window.motionAudit;
window.rollGradeSettled=()=>phase==="pre"&&!preShift;
window.motionAudit=async()=>{
 const m=originalAudit();
 if(phase!=='post'||!record)return m;
 const {frames,counts,length}=packLiveTimeline();
 const digest=await crypto.subtle.digest('SHA-256',frames.buffer);
 const grade=({i,type,release,score,read,timing,pass,eyeScore,chains,gradeParts,prob,risk,decisionValue,decisionEPA})=>
  ({i,type,release,score,read,timing,pass,eyeScore,chains,gradeParts,prob,risk,decisionValue,decisionEPA});
 return {...m,details:{timeline:Array.from(new Uint8Array(digest)),counts,length,limit,contactTime,contactRusher,
  rollout:landedRolloutInput&&{seed:landedRolloutInput.seedPlay,side:landedRolloutInput.side,at:landedRolloutInput.ex},chosen:grade(record),
  options:record.rankedChoices?.map(grade),escape:record.escapeOptions}};
};
""".replace('FORCE_TRAJECTORY_FALLBACK','true' if arm else 'false')
  i=raw.rindex('})();');html=raw[:i]+hook+extra+raw[i:]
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
   p.wait_for_function("rollGradeSettled()")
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

for a,b in zip(before,after):
 detail_a,detail_b=a['details'],b['details']
 assert a['roll']==b['roll'] and a['roll']['at']==.55,(a['roll'],b['roll'])
 assert 'workerMs' in a['probe'] and 'workerMs' not in b['probe'],(a['probe'],b['probe'])
 summary={'scenario':a['physics']['scenario'],'coverage':a['physics']['cover'],
          'physics_match':recorded(a)==recorded(b),
          'grades':[a['physics']['grade'],b['physics']['grade']],
          'components_match':detail_a['chosen']==detail_b['chosen'],
          'timeline_match':all(detail_a[k]==detail_b[k] for k in ('timeline','counts','length','limit','contactTime','contactRusher','rollout')),
          'choices_match':detail_a['options']==detail_b['options'],
          'escape_match':detail_a['escape']==detail_b['escape']}
 if not all(v for k,v in summary.items() if k.endswith('_match')):
  summary['details']=[detail_a,detail_b]
 print(json.dumps(summary),flush=True)
