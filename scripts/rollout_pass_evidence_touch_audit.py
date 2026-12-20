"""Verify rollout evidence in Film Room against matched Daily Five releases."""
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
 return {phase,settled:!preShift,coaching:document.querySelector('#vquickreview .snap-coaching')?.textContent,evidence:e&&actualPassExplanation(e)?.message,probe,roll:e?.rollVisual??null,pressure:e?.pressure??null,releaseGap:e?.releaseSeparation??null,arrivalGap:e?.catchAttempt?.separation??null,physics:{scenario:s[0],cover:s[5],seed:seedPlay,
  result:e?.result,reason:e?.deadReason,gain:e?.gain,release:e?.release,grade:e?.score,
  epa:e?.epa?.value,stats,rating:$('vpassrating').textContent}};
};
"""
engine=sys.argv[1]
mode=sys.argv[3] if len(sys.argv)>3 else 'worker'
assert mode in ('worker','sync','baseline')
if mode=='sync':hook='requestTrajectory=()=>false;startReferenceRequest=()=>{};\n'+hook

width=int(os.environ.get('AUDIT_WIDTH','390'));height=844 if width==390 else 658
with sync_playwright() as pw:
 b=pw.webkit.launch() if engine=='webkit' else pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],
  args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 all_rows=[]
 for src in (Path(sys.argv[2]),Path(sys.argv[2]) if mode=='baseline' else Path(__file__).resolve().parents[1]):
  raw=(src/'index.html').read_text()
  i=raw.rindex('})();');html=raw[:i]+hook+raw[i:]
  c=b.new_context(viewport={'width':width,'height':height},is_mobile=True,has_touch=True,device_scale_factor=3,service_workers='block')
  def route(q):
   if not q.request.url.startswith(base):return q.abort()
   f=urlsplit(q.request.url[len(base):]).path or 'index.html'
   if f.endswith(('.json','.csv','.gz')):return q.abort()
   try:q.fulfill(status=200,body=html if f=='index.html' else (src/f).read_bytes(),content_type=mimetypes.guess_type(f)[0] or 'application/octet-stream')
   except OSError:q.abort()
  c.route('**/*',route)
  p=c.new_page();p.set_default_timeout(15000);errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
  p.clock.set_fixed_time(datetime(2026,12,17,23,0,tzinfo=timezone.utc))
  p.goto(base,wait_until='domcontentloaded')
  p.locator('#navdaily').tap()
  rows=[]
  for j in range(5):
   p.wait_for_function("motionAudit().phase==='pre'&&motionAudit().settled")
   p.evaluate('armMotionAudit('+('true' if j in (0,2,4) else 'false')+')')
   p.get_by_role('button',name='SNAP BALL',exact=True).tap()
   p.get_by_role('button',name='TEACH TAPE',exact=True).wait_for(timeout=25000)
   row=p.evaluate('motionAudit()');rows.append(row)
   assert row['physics']['release']==.95 and isinstance(row['physics']['epa'],(int,float)),row
   p.get_by_role('button',name='Compare every throw',exact=True).tap()
   assert p.locator('#vscrub').is_visible()
   row['film']=p.locator('#vfilmnotes .rollout-evidence').all_text_contents()
   p.get_by_role('button',name='RELEASE FRAME',exact=True).tap()
   p.get_by_role('button',name='BACK TO GRADE',exact=True).tap()
   assert p.locator('#vquickreview .snap-coaching').text_content()==row['coaching']
   print(src.name,j,row['physics']['result'],row['roll'],flush=True)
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

rolls=0
for a,b in zip(before,after):
 assert recorded(a)==recorded(b),(a,b)
 assert a['coaching']==b['coaching'] and a['evidence']==b['evidence']
 assert a['roll']==b['roll'] and a['pressure']==b['pressure'] and a['releaseGap']==b['releaseGap'] and a['arrivalGap']==b['arrivalGap']
 assert not a['film']
 if b['roll']:
  rolls+=1
  assert len(b['film'])==1,b
  line=b['film'][0]
  direction='left' if b['roll']['dir']<0 else 'right'
  assert 'Rolled '+direction in line and f"{b['pressure']:.1f} yd from the QB" in line,line
  if b['arrivalGap'] is not None:assert f"{b['arrivalGap']:.1f} yd at the catch attempt" in line,line
  else:assert 'at the catch attempt' not in line,line
 else:assert not b['film'],b
assert rolls==3,(before,after)
print(json.dumps({'size':[width,height],'matched':len(before),'rollouts':rolls,'physical_stats_unchanged':True}))
