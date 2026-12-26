"""Actual mobile hot-route tap, fixed modeled scenario and freeze release.
Only isolated scenario selection, read-only trajectory receipts and clock hold
are test instrumentation. The UI performs hot route, snap and pass.
"""
import json,mimetypes,os
from datetime import datetime,timezone
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
BASE='https://pab55.github.io/Pocket-General-/'
HOOK="""
let optionTestWitness=null,optionTestArmed=false,optionTestReady=false,optionTestAt=0,optionTestActive=new Set();
const optionTestPick=pickScenario,optionTestDraw=draw;
pickScenario=(key,state)=>optionTestWitness?generateScenario(hash32('role-holdout:'+optionTestWitness.seed),{...state,coverage:optionTestWitness.scheme,rush:optionTestWitness.rush}):optionTestPick(key,state);
startReferenceRequest=()=>{cancelReferenceRequest();};
window.optionTestSetup=async()=>{
 await loadCalibration();await requestRosters();
 const club=ensureRoster(makeCamp('season',1,[],'LAR'));campaigns.season=club;beginCampaign('season');
 optionTestWitness={scheme:'Tampa 2',rush:4,seed:'LAR:8:0'};club.next={spot:34,down:2,need:9,n:24};club.pending=false;restoreCampaign();settlePreShift();preShift=null;
 return {seed:seedPlay,scenario:s[0],cover:s[5],limit,mode};
};
window.optionTestReceipt=()=>{
 const i=3,frames=sim.slice(0,Math.floor(limit/DT)+1).map((f,k)=>({t:k*DT,x:f.rx[i].x,z:f.rx[i].z}));
 let arrival=null,travel=0,reversals=0;
 for(let k=2;k<frames.length;k++){
  const a=frames[k-2],b=frames[k-1],p=frames[k],dx=p.x-b.x,dz=p.z-b.z,v=Math.hypot(dx,dz)/DT;
  if(arrival===null&&p.t>1.7&&v<.65)arrival=k;
  if(arrival!==null&&k>arrival){travel+=Math.hypot(dx,dz);if((b.x-a.x)*dx+(b.z-a.z)*dz<-.0001*DT*DT)reversals++;}
 }
 return {seed:seedPlay,limit,hot:structuredClone(hot),arrival:arrival===null?null:frames[arrival].t,travel,reversals,frames:arrival===null?0:frames.length-arrival-1};
};
window.optionTestArm=at=>{optionTestAt=at;optionTestReady=false;optionTestArmed=true;optionTestActive.clear();};
draw=function(){
 const r=optionTestDraw();if(['live','flight','yac','scramble'].includes(phase))optionTestActive.add(performanceBackend());
 if(optionTestArmed&&!optionTestReady&&phase==='live'&&!physicsPending&&t>=optionTestAt){optionTestReady=true;t=optionTestAt;playbackStamp=performance.now()+100000;optionTestDraw();}
 return r;
};
window.optionTestRelease=()=>{playbackStamp=performance.now();};
window.optionTestView=()=>{const e=record;return {phase,t,ready:optionTestReady,pick,release,backend:performanceBackend(),skinned:engine2PreviewGPU?.batch?.skinnedTeam===true,active:[...optionTestActive],record:e?{result:e.result,gain:e.gain,epa:e.epa?.value,release:e.release,type:e.type,i:e.i,reason:e.deadReason}:null};};
"""
def play(b,root,w,three):
 raw=(root/'index.html').read_text();i=raw.rindex('})();');html=raw[:i]+HOOK+raw[i:]
 c=b.new_context(viewport={'width':w,'height':844 if w==390 else 658},is_mobile=True,has_touch=True,device_scale_factor=2,service_workers='block')
 def route(q):
  if not q.request.url.startswith(BASE):return q.abort()
  f=urlsplit(q.request.url[len(BASE):]).path or 'index.html'
  try:q.fulfill(body=html if f=='index.html' else (root/f).read_bytes(),content_type=mimetypes.guess_type(f)[0] or 'application/octet-stream')
  except OSError:q.abort()
 c.route('**/*',route);p=c.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.clock.set_fixed_time(datetime(2026,12,25,18,tzinfo=timezone.utc))
 p.goto(BASE+('?engine2=1&engine2surface=shared&engine2mesh=resident&engine2asset=skinnedteam' if three else ''),wait_until='domcontentloaded')
 boot=p.evaluate('optionTestSetup()');assert boot['cover']=='Tampa 2' and boot['mode']=='season',boot
 btn=lambda n:p.get_by_role('button',name=n,exact=True)
 if not btn('HOT ROUTE').is_visible():p.locator('#vplaymenu').tap()
 btn('HOT ROUTE').tap();p.locator('#vtargets button[data-receiver="3"]').tap();btn('OPTION').tap()
 receipt=p.evaluate('optionTestReceipt()');print(json.dumps({'width':w,'three':three,'boot':boot,'receipt':receipt}),flush=True)
 assert receipt['hot']['3']=='OPTION' and receipt['arrival'] is not None and receipt['frames']>=12,receipt
 at=min(3.05,receipt['limit']-.15);assert at>=receipt['arrival']+.1,receipt
 p.evaluate('optionTestArm',at);btn('SNAP BALL').tap();p.wait_for_function("optionTestView().ready&&optionTestView().phase==='live'",timeout=40000)
 p.locator('#vtargets button[data-receiver="3"]').tap();p.wait_for_function("optionTestView().phase==='choose'&&optionTestView().pick===3")
 assert abs(p.evaluate('optionTestView()')['release']-at)<1e-8
 p.locator('#vactions [data-pass-style=touch]').tap();p.evaluate('optionTestRelease()');btn('TEACH TAPE').wait_for(timeout=45000)
 r=p.evaluate('optionTestView()');assert r['record']['i']==3 and r['record']['type']=='touch'
 assert not three or r['skinned'],r;assert r['active']==['gpu-engine2-preview' if three else 'gpu-field'],r
 btn('Compare every throw').tap();assert p.get_by_role('region',name='Every throw at your release').locator('button[data-pass-type]').count()==15
 btn('BACK TO GRADE').tap();btn('NEXT SNAP').tap();p.wait_for_function("optionTestView().phase==='pre'")
 assert not errors,errors;c.close();return {'boot':boot,'receipt':receipt,'post':r}
if __name__=='__main__':
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  rows=[]
  for w,three in [(320,False),(390,True)]:
   a=play(b,Path(os.environ['BASELINE_REPO']),w,three);z=play(b,ROOT,w,three)
   assert a['boot']==z['boot'],(a,z);assert a['receipt']['seed']==z['receipt']['seed'];assert a['receipt']['reversals']>=10 and z['receipt']['reversals']<=2 and z['receipt']['travel']<a['receipt']['travel'],(a,z)
   rows.append({'width':w,'three':three,'before':a,'after':z})
  Path(os.environ['AUDIT_OUTPUT']).write_text(json.dumps(rows,indent=2));b.close()
