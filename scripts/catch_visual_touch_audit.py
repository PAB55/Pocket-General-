"""Compare five matched live snaps plus ball coordinates at recorded catches."""
import json,mimetypes,os,sys
from datetime import datetime,timezone
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

base='https://pab55.github.io/Pocket-General-/'
hook="""
// Use the real synchronous kernels in both arms so worker deadlines do not confound the graphics comparison.
requestTrajectory=()=>false;
startReferenceRequest=()=>{};
let sent=false;const drawOriginal=draw;
draw=function(){
 const ret=drawOriginal();
 if(phase==='live'&&!sent&&t>=.9){
  sent=true;queueMicrotask(()=>{if(phase!=='live')return;t=.9;playbackStamp=performance.now()+1000;
  choose(1);document.querySelector('#vactions [data-pass-style=touch]')?.click();});
 }
 return ret;
};
window.armMotionAudit=()=>{sent=false;};
window.motionAudit=()=>{
 const e=record;
 const stats=JSON.parse(JSON.stringify(sessionStats));
 let attach=null;
 if(e?.i>=0&&['COMPLETE','INTERCEPTION'].includes(e.result)&&e.end>e.catchAt){
  const carrier=sampleRunner(e,e.catchAt),flying=screenBall(e,e.catchAt-e.release),p=project(carrier);
  const oldBall=[p.x+4*p.k,p.y-4*p.k];
  let actualBall=oldBall;
  if(typeof drawCarriedFootball==='function'){
   const saved=drawFootball;
   try{drawFootball=(x,y)=>{actualBall=[x,y];};drawCarriedFootball(e,e.catchAt,carrier);}
   finally{drawFootball=saved;}
  }
  if(JSON.stringify(sessionStats)!==JSON.stringify(stats))throw Error('Rendering mutated session stats');
  attach={gap:Math.hypot(flying.x-actualBall[0],flying.y-actualBall[1]),flying:[flying.x,flying.y],oldBall};
 }
 return {phase,attach,physics:{scenario:s[0],cover:s[5],seed:seedPlay,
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
 for src in (Path(sys.argv[2]),Path(__file__).resolve().parents[1]):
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
  p=c.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
  p.clock.set_fixed_time(datetime(2026,12,17,23,0,tzinfo=timezone.utc))
  p.goto(base,wait_until='domcontentloaded')
  p.locator('#navdaily').tap()
  rows=[]
  for j in range(5):
   p.wait_for_function("motionAudit().phase==='pre'")
   p.evaluate('armMotionAudit()')
   p.get_by_role('button',name='SNAP BALL',exact=True).tap()
   p.get_by_role('button',name='TEACH TAPE',exact=True).wait_for(timeout=25000)
   row=p.evaluate('motionAudit()');rows.append(row)
   assert row['physics']['release']==.9 and isinstance(row['physics']['epa'],(int,float)),row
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
assert list(map(recorded,before))==list(map(recorded,after)), [
 (j,{k:(a[k],b[k]) for k in a if a[k]!=b[k]})
 for j,(a,b) in enumerate(zip(map(recorded,before),map(recorded,after))) if a!=b
]
pairs=[(a['attach'],b['attach']) for a,b in zip(before,after) if a['attach']]
assert pairs and max(a['gap'] for a,b in pairs)>1 and all(b and b['gap']<1e-9 and a['flying']==b['flying'] for a,b in pairs),pairs
print(json.dumps(dict(engine=engine,width=width,height=height,matched_snaps=len(before),
  results=[r['physics']['result'] for r in before],catches=len(pairs),
  grades=[[r['physics']['grade'] for r in arm] for arm in (before,after)],
  before_gap=[round(a['gap'],2) for a,b in pairs],after_gap=[b['gap'] for a,b in pairs])))
