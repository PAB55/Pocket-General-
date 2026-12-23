
"""Matched Daily Five snaps and recorded missed-catch animation in Film Room."""
import hashlib,json,mimetypes,os,sys
from datetime import datetime,timezone
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

base='https://pab55.github.io/Pocket-General-/'
hook="""
let sent=false, frames=[], backend=new Set();
const original=draw;
window.bridgeLog=()=>{
 const api=window.PGEngine2LivePreview;
 if(!api)return false;
 const frame=api.frame;
 api.frame=function(...args){
  const f=frame(...args);
  if(f&&(phase==='flight'||phase==='film')){
   const e=phase==='film'?record:flight, ev=args[2], a=f.action;
   const miss=ev.findIndex(r=>r.pose?.missBlend>0),tip=ev.findIndex(r=>r.pose?.tipBlend>0),catching=ev.findIndex(r=>r.pose?.catchBlend>0&&!r.pose?.carry);
   if(miss>=0||tip>=0||catching>=0)frames.push({phase,t,miss,tip,catching,action:JSON.parse(JSON.stringify(a)),result:e?.result,receipt:e?.passContact??null});
  }
  return f;
 };
 return true;
};
draw=function(){
 const ret=original();if(phase==='flight')backend.add(performanceBackend());
 if(phase==='live'&&!sent&&t>=.95){
  sent=true;queueMicrotask(()=>{if(phase!=='live')return;t=.95;playbackStamp=performance.now()+1000;
  choose(1);document.querySelector('#vactions [data-pass-style=touch]')?.click();});
 }
 return ret;
};
window.armMotionAudit=()=>{sent=false;frames=[];backend.clear();};
window.motionAudit=()=>{
 const e=record;
 return {phase,settled:!preShift,frames:frames.slice(),backend:[...backend],attempt:e?.catchAttempt??null,tip:e?.passContact??null,physics:{scenario:s[0],cover:s[5],seed:seedPlay,
 result:e?.result,reason:e?.deadReason,gain:e?.gain,release:e?.release,grade:e?.score,
 epa:e?.epa?.value,stats:JSON.parse(JSON.stringify(sessionStats)),rating:$('vpassrating').textContent}};
};
window.filmMotionAudit=()=>{
 const originalBall=drawFootball,saved=t;
 t=record.catchAt-.12;
 let balls=[];
 try{drawFootball=(...args)=>{balls.push(args.slice(0,3));return originalBall(...args);};draw();}
 finally{drawFootball=originalBall;}
 const result={t,balls,backend:performanceBackend(),frames:frames.filter(f=>f.phase==='film').slice(-1)};t=saved;draw();return result;
};
"""
tip_mode=os.environ.get('AUDIT_PICK')=='1'
if tip_mode:
 hook=hook.replace("choose(1);document.querySelector('#vactions [data-pass-style=touch]')?.click();",'''let chosen=null;
 for(const at of [.82,.65,.5,.95,1.19,1.55,2.07]){
  if(chosen)break;if(at>=limit-.08)continue;
  for(const type of ['bullet','touch','lob'])for(let i=0;i<5&&!chosen;i++){
   if(!availableReceiver(i,at))continue;
   const e=resolvePassFlight({...evaluate(i,type,at),captureCatchAttempt:true});
   if(e.result==='INTERCEPTION'&&!e.tipRecovery)chosen=[i,type,at];
  }
 }
 if(chosen){t=chosen[2];choose(chosen[0]);document.querySelector('#vactions [data-pass-style='+chosen[1]+']').click();}
 else {choose(1);document.querySelector('#vactions [data-pass-style=touch]')?.click();}
 ''')
width=int(os.environ.get('AUDIT_WIDTH','390'));height=844 if width==390 else 658
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],
  args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'],timeout=15000)
 all_rows=[]
 for src in (Path(sys.argv[1]),Path(__file__).resolve().parents[1]):
  raw=(src/'index.html').read_text()
  i=raw.rindex('})();');html=raw[:i]+hook+raw[i:]
  c=b.new_context(viewport={'width':width,'height':height},is_mobile=True,has_touch=True,device_scale_factor=2,service_workers='block')
  def route(q):
   if not q.request.url.startswith(base):return q.abort()
   f=urlsplit(q.request.url[len(base):]).path or 'index.html'
   if f.endswith(('.json','.csv','.gz')):return q.abort()
   try:q.fulfill(status=200,body=html if f=='index.html' else (src/f).read_bytes(),content_type=mimetypes.guess_type(f)[0] or 'application/octet-stream')
   except OSError:q.abort()
  c.route('**/*',route)
  p=c.new_page();p.set_default_timeout(20000);errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
  p.clock.set_fixed_time(datetime(2026,12,14 if tip_mode else 17,23,0,tzinfo=timezone.utc))
  p.goto(base+'?engine2=1&engine2surface=shared',wait_until='networkidle')
  assert p.evaluate('bridgeLog()')
  p.locator('#navdaily').tap()
  rows=[]
  for j in range(5):
   p.wait_for_function("motionAudit().phase==='pre'&&motionAudit().settled")
   p.evaluate('armMotionAudit()')
   p.get_by_role('button',name='SNAP BALL',exact=True).tap()
   p.get_by_role('button',name='TEACH TAPE',exact=True).wait_for(timeout=25000)
   row=p.evaluate('motionAudit()');rows.append(row)
   print(src.name,j,row['physics']['result'],bool(row['attempt']),row['backend'],len(row['frames']),flush=True)
   assert row['physics']['release'] in (.5,.65,.82,.95,1.19,1.55,2.07) and isinstance(row['physics']['epa'],(int,float)),row
   assert row['backend']==['gpu-engine2-preview'],row['backend']
   if row['physics']['result'] in ('COMPLETE','INTERCEPTION') and not (tip_mode and row['physics']['result']!='INTERCEPTION'):
    p.get_by_role('button',name='Compare every throw',exact=True).tap()
    row['film']=p.evaluate('filmMotionAudit()')
    p.get_by_role('button',name='BACK TO GRADE',exact=True).tap()
   p.get_by_role('button',name='RESULTS' if j==4 else 'NEXT SNAP',exact=True).tap()
  assert not errors,errors
  all_rows.append(rows);c.close()
 b.close()
before,after=all_rows
assert [r['physics'] for r in before]==[r['physics'] for r in after]
assert [(r['attempt'],r['tip']) for r in before]==[(r['attempt'],r['tip']) for r in after]
pairs=[(a,b) for a,b in zip(before,after) if 'film' in a]
assert pairs,all_rows
for a,b in pairs:
 old,new=a['film'],b['film']
 assert old['t']==new['t'] and old['balls']==new['balls'] and new['backend']=='gpu-engine2-preview'
 assert new['frames'],new
 f=new['frames'][-1]
 assert f['catching']>=0 and f['action']['catchReceiver']==f['catching']+1 and f['action']['owner']==-1 and f['action']['catchReach']>.45
 assert any(f['action']['catchReceiver']==f['catching']+1 and f['action']['owner']==-1 for f in b['frames'] if f['catching']>=0),b
 assert not any(f['action'].get('catchReceiver',-1)>=0 for f in a['frames'])
print(json.dumps(dict(width=width,matched=len(before),event='interception' if tip_mode else 'completion',qualified=len(pairs),samePhysics=True,engine2=True)))
Path('/tmp/engine2-catch-reach-'+str(width)+('-pick' if tip_mode else '')+'.json').write_text(json.dumps(all_rows))
