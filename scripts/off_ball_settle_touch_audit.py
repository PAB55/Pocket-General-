"""Actual touchscreen pass; measure the off-ball seated non-target receiver from recorded air frames."""
import json,mimetypes,os
from datetime import datetime,timezone
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
BASE='https://pab55.github.io/Pocket-General-/'
HOOK="""
let witness=null,armed=false,ready=false,active=new Set();
const orig=pickScenario,origDraw=draw;
pickScenario=(key,state)=>witness?generateScenario(hash32('role-holdout:'+witness.seed),{...state,coverage:witness.scheme,rush:witness.rush}):orig(key,state);
window.setup=async()=>{
 await loadCalibration();await requestRosters();const club=ensureRoster(makeCamp('dynasty',1,[],'DEN'));campaigns.dynasty=club;beginCampaign('dynasty');club.coachRole='both';
 witness={scheme:'Cover 2 Man',rush:4,seed:'DEN:5:0'};club.next={spot:34,down:2,need:9,n:15};club.pending=false;restoreCampaign();settlePreShift();preShift=null;return {seed:seedPlay,scenario:s[0],cover:s[5]};
};
startReferenceRequest=()=>{cancelReferenceRequest();};
draw=function(){
 const v=origDraw();
 if(['live','flight','yac','scramble'].includes(phase))active.add(performanceBackend());
 if(armed&&!ready&&phase==='live'&&!physicsPending&&t>=2.75){ready=true;t=2.75;playbackStamp=performance.now()+100000;origDraw();}
 return v;
};
window.arm=()=>{armed=true;ready=false;active.clear();};
window.releaseClock=()=>{playbackStamp=performance.now();};
window.offBallReceipt=()=>{const e=record,f=e?.airFrames;if(!Array.isArray(f)||f.length<20)return null;let travel=0,rev=0,last=null;for(let k=8;k<f.length;k++){const a=f[k-1].rx[1],p=f[k].rx[1],v=[p.x-a.x,p.z-a.z];travel+=Math.hypot(...v);if(last&&last[0]*v[0]+last[1]*v[1]<-.0001*DT*DT)rev++;last=v;}return {frames:f.length,travel,rev,first:f[7].rx[1],last:f.at(-1).rx[1]};};
window.view=()=>{const e=record,box=cv.getBoundingClientRect(),h=hits.filter(h=>h.i===3&&availableReceiver(h.i,t)).at(-1);return {ready,phase,t,pick,release,seed:seedPlay,backend:performanceBackend(),skinned:engine2PreviewGPU?.batch?.skinnedTeam===true,active:[...active],hit:h?{x:box.x+h.x*box.width/W,y:box.y+h.y*box.height/H}:null,offBall:offBallReceipt(),record:e?{result:e.result,gain:e.gain,epa:e.epa?.value,release:e.release,type:e.type,i:e.i,reason:e.deadReason,attempt:e.catchAttempt??null,contact:e.passContact??null,executionChance:e.executionChance??null}:null};};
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
 boot=p.evaluate('setup()');assert boot=={'seed':1140636590,'scenario':'SNAG','cover':'Cover 2 Man'},boot
 p.evaluate('arm()');p.get_by_role('button',name='SNAP BALL',exact=True).tap()
 p.wait_for_function("view().ready&&view().phase==='live'",timeout=40000)
 p.locator('#vfield').scroll_into_view_if_needed();h=p.evaluate('view()')['hit'];assert h,h
 p.touchscreen.tap(h['x'],h['y']);p.wait_for_function("view().phase==='choose'&&view().pick===3")
 p.wait_for_timeout(300);assert p.evaluate('view()')['t']==2.75
 p.locator('#vactions [data-pass-style=lob]').tap();p.evaluate('releaseClock()')
 p.wait_for_function("view().phase==='post'",timeout=40000)
 r=p.evaluate('view()');assert r['record']['release']==2.75 and r['record']['i']==3 and r['record']['type']=='lob',r
 assert not three or r['skinned'],r;assert r['active']==['gpu-engine2-preview' if three else 'gpu-field'],r
 p.get_by_role('button',name='Compare every throw',exact=True).tap()
 assert p.get_by_role('region',name='Every throw at your release').locator('button[data-pass-type]').count()==15
 assert p.evaluate('view()')['record']==r['record'];assert p.evaluate('view()')['offBall']==r['offBall']
 p.get_by_role('button',name='BACK TO GRADE').tap();p.get_by_role('button',name='NEXT SNAP',exact=True).tap();p.wait_for_function("view().phase==='pre'")
 assert not errors,errors
 c.close();return r
if __name__=='__main__':
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  rows=[]
  for w,three in [(320,False),(390,True)]:
   a=play(b,Path(os.environ['BASELINE_REPO']),w,three);z=play(b,ROOT,w,three)
   print(json.dumps({'width':w,'three':three,'before':a,'after':z}),flush=True)
   assert a['record']==z['record'],(a,z)
   assert a['offBall'] and z['offBall'] and a['offBall']['frames']==z['offBall']['frames'],(a,z);assert a['offBall']['rev']>=5 and z['offBall']['rev']<=2 and z['offBall']['travel']<a['offBall']['travel']*.1,(a,z)
   rows.append({'width':w,'three':three,'before':a,'after':z})
  Path(os.environ['AUDIT_OUTPUT']).write_text(json.dumps(rows,indent=2))
  b.close()
