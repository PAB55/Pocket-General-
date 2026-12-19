
"""Matched Daily Five snaps and recorded missed-catch animation in Film Room."""
import hashlib,json,mimetypes,os,sys
from datetime import datetime,timezone
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

base='https://pab55.github.io/Pocket-General-/'
hook="""
let sent=false, live=[], draws=0;
const drawOriginal=draw;
draw=function(){
 const ret=drawOriginal();
 if(phase==='flight'&&flight?.result==='INCOMPLETE'&&flight?.catchAttempt){
  const p=eventPose(flight,t,'rx',flight.i,5,engine2ReducedMotion.matches);
  const delta=t-flight.release-flight.catchAttempt.elapsed;
  if(Math.abs(delta)<.18)draws++;
  if(p.missBlend>0){if(p.carry)throw Error('Missed catch gained possession');live.push(delta);}
 }
 if(phase==='live'&&!sent&&t>=.95){
  sent=true;queueMicrotask(()=>{if(phase!=='live')return;t=.95;playbackStamp=performance.now()+1000;
  choose(1);document.querySelector('#vactions [data-pass-style=touch]')?.click();});
 }
 return ret;
};
window.armMotionAudit=()=>{sent=false;live=[];draws=0;};
window.motionAudit=()=>{
 const e=record;
 const stats=JSON.parse(JSON.stringify(sessionStats));
 return {phase,settled:!preShift,live:live.slice(),draws,attempt:e?.catchAttempt??null,tip:e?.passContact??null,physics:{scenario:s[0],cover:s[5],seed:seedPlay,
  result:e?.result,reason:e?.deadReason,gain:e?.gain,release:e?.release,grade:e?.score,
  epa:e?.epa?.value,stats,rating:$('vpassrating').textContent}};
};
window.onReleaseFrame=()=>phase==='film'&&Math.abs(t-record.release)<1e-9;
window.filmMotionAudit=()=>{
 const e=record;
 const p=eventPose(e,t,'rx',e.i,5,engine2ReducedMotion.matches);
 const other=eventPose(e,t,'rx',(e.i+1)%5,5);
 const original=drawFootball;
 let balls=[];
 try{drawFootball=(...args)=>{balls.push(args.slice(0,3));return original(...args);};draw();}
 finally{drawFootball=original;}
 const gpu=gpuLayers?.canvas.hidden===false;
 return {t,p,other,balls,backend:gpu?"gpu":"canvas",hashInput:(gpu?gpuLayers.canvas:cv).toDataURL(),end:e.end,elapsed:e.catchAttempt.elapsed};
};
"""
engine=sys.argv[1]
mode=sys.argv[3] if len(sys.argv)>3 else 'worker'
assert mode in ('worker','sync','baseline')
if mode=='sync':hook='requestTrajectory=()=>false;startReferenceRequest=()=>{};\n'+hook

width=int(os.environ.get('AUDIT_WIDTH','390'));height=844 if width==390 else 658
with sync_playwright() as pw:
 b=pw.webkit.launch() if engine=='webkit' else pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],
  args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] if os.environ.get('AUDIT_RENDERER')=='auto' else ['--disable-gpu'],timeout=15000)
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
  p=c.new_page();p.set_default_timeout(20000);errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
  p.clock.set_fixed_time(datetime(2026,12,17,23,0,tzinfo=timezone.utc))
  print(src.name,'starting',flush=True)
  p.goto(base,wait_until='domcontentloaded')
  p.locator('#navdaily').tap()
  if os.environ.get('AUDIT_RENDERER')!='auto':p.locator('#vrenderer').evaluate("(e)=>{e.value='canvas';e.dispatchEvent(new Event('change'))}")
  rows=[]
  for j in range(5):
   p.wait_for_function("motionAudit().phase==='pre'&&motionAudit().settled")
   p.evaluate('armMotionAudit(false)')
   p.get_by_role('button',name='SNAP BALL',exact=True).tap()
   p.get_by_role('button',name='TEACH TAPE',exact=True).wait_for(timeout=25000)
   row=p.evaluate('motionAudit()');rows.append(row)
   print(src.name,j,row['physics']['result'],bool(row['attempt']),flush=True)
   assert row['physics']['release']==.95 and isinstance(row['physics']['epa'],(int,float)),row
   if row['physics']['result']=='INCOMPLETE' and row['attempt'] and not row['tip']:
    p.get_by_role('button',name='Compare every throw',exact=True).tap()
    assert p.locator('#vscrub').is_visible()
    p.get_by_role('button',name='VIEW CATCH ATTEMPT',exact=True).tap()
    film=p.evaluate('filmMotionAudit()')
    film['hash']=hashlib.sha256(film.pop('hashInput').encode()).hexdigest()
    row['film']=film
    p.get_by_role('button',name='RELEASE FRAME',exact=True).tap()
    p.wait_for_function('onReleaseFrame()')
    row['releaseFilm']=p.evaluate('filmMotionAudit().p')
    p.get_by_role('button',name='BACK TO GRADE',exact=True).tap()
   p.get_by_role('button',name='RESULTS' if j==4 else 'NEXT SNAP',exact=True).tap()
  assert not errors,errors
  all_rows.append(rows);c.close()
 b.close()

before,after=all_rows
keys={'points','first','optimal','benchmarkCount','benchmarkNear','benchmarkGap','readPts','timingPts','passPts','eyePts','situationPts'}
def recorded(r):
 data=dict(r['physics']);data.pop('grade')
 data['stats']={k:v for k,v in data['stats'].items() if k not in keys}
 return data
assert list(map(recorded,before))==list(map(recorded,after)),(before,after)
assert [(r['attempt'],r['tip']) for r in before]==[(r['attempt'],r['tip']) for r in after]
pairs=[(a,b) for a,b in zip(before,after) if 'film' in a]
assert pairs,all_rows
for a,b in pairs:
 old,new=a['film'],b['film']
 assert a['draws'] and b['draws'] and not a['live'] and b['live'],(a,b)
 assert old['t']==new['t'] and abs(new['t']-b['physics']['release']-new['elapsed'])<1e-9
 assert (old['p'].get('missBlend') or 0)==0 and new['p']['missBlend']>.84 and not new['p']['catchBlend']
 assert not new['p']['carry'] and not new['other']['missBlend'] and not b['releaseFilm']['missBlend'],(new['p'],new['other'],b['releaseFilm'])
 assert old['backend']==new['backend']==('gpu' if os.environ.get('AUDIT_RENDERER')=='auto' else 'canvas')
 assert old['balls']==new['balls'] and old['hash']!=new['hash'],(old,new)
print(json.dumps(dict(width=width,engine=engine,mode=mode,matched=len(before),attempts=len(pairs),
 results=[r['physics']['result'] for r in after],live_reaches=[len(b['live']) for a,b in pairs])))
