"""Actual touchscreen pass; measure unassigned support spacing in recorded after-catch movement."""
import json,mimetypes,os
from datetime import datetime,timezone
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
ROOT=Path(os.environ.get("CANDIDATE_REPO",Path(__file__).resolve().parents[1]))
BASE='https://pab55.github.io/Pocket-General-/'
HOOK="""
let witness=null,armed=false,ready=false,yacReady=false,active=new Set();
const orig=pickScenario,origDraw=draw;
pickScenario=(key,state)=>witness?generateScenario(hash32('role-holdout:'+witness.seed),{...state,coverage:witness.scheme,rush:witness.rush}):orig(key,state);
window.setup=async()=>{
 await loadCalibration();await requestRosters();const club=ensureRoster(makeCamp('dynasty',1,[],'SF'));campaigns.dynasty=club;beginCampaign('dynasty');club.coachRole='both';
 witness={scheme:'Cover 9',rush:4,seed:'SF:7:1'};club.next={spot:72,down:3,need:7,n:16};club.pending=false;restoreCampaign();const match=Array.from({length:100},(_,j)=>j).find(j=>hash32(scenarioKey(j)+':'+scenarioInfo.id)===2745429000);if(match!==undefined){club.next.n=match;restoreCampaign();}settlePreShift();preShift=null;return {seed:seedPlay,scenario:s[0],cover:s[5],id:scenarioInfo.id,n,match,key:scenarioKey()};
};
startReferenceRequest=()=>{cancelReferenceRequest();};
draw=function(){
 const v=origDraw();
 if(['live','flight','yac','scramble'].includes(phase))active.add(performanceBackend());
 if(armed&&!ready&&phase==='live'&&!physicsPending&&t>=1.75){ready=true;t=1.75;playbackStamp=performance.now()+100000;origDraw();}
 if(!yacReady&&phase==='yac'&&flight?.catchAt!=null&&t>=flight.catchAt+.5){yacReady=true;t=flight.catchAt+.5;playbackStamp=performance.now()+100000;origDraw();}
 return v;
};
window.arm=()=>{armed=true;ready=false;yacReady=false;active.clear();};
window.releaseClock=()=>{playbackStamp=performance.now();};
window.offBallReceipt=()=>{const e=record,f=e?.runFrames;if(!Array.isArray(f)||f.length<2)return null;let overlap=0,deep=0,pairs=0;for(const frame of f){const team=[...frame.rx,...frame.ol];for(let i=0;i<team.length;i++)for(let j=i+1;j<team.length;j++){const d=Math.hypot(team[i].x-team[j].x,team[i].z-team[j].z);pairs++;overlap+=d<.72;deep+=d<.5;}}return {frames:f.length,overlap,deep,pairs};};
window.hud=()=>{const rect=el=>{const r=el.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,right:r.right,bottom:r.bottom};},arena=document.querySelector('#pg5 .arena'),event=$('vplayevent'),pocket=$('vpocket'),pressure=$('vpockettext'),a=rect(arena),e=rect(event);return {arena:a,event:e,pocket:rect(pocket),overlap:Math.max(0,Math.min(a.right,e.right)-Math.max(a.x,e.x))*Math.max(0,Math.min(a.bottom,e.bottom)-Math.max(a.y,e.y)),label:event.querySelector('strong')?.textContent||'',detail:event.querySelector('small')?.textContent||'',visible:!event.hidden&&getComputedStyle(event).visibility==='visible'&&getComputedStyle(event).display!=='none',pressure:getComputedStyle(pressure).visibility,eventFlag:pocket.dataset.event||null,alert:pocket.dataset.alert,parent:event.parentElement.id||event.parentElement.className,pointer:getComputedStyle(event).pointerEvents};};
window.view=()=>{const e=record,box=cv.getBoundingClientRect(),h=hits.filter(h=>h.i===2&&availableReceiver(h.i,t)).at(-1);return {ready,yacReady,phase,t,pick,release,seed:seedPlay,backend:performanceBackend(),skinned:engine2PreviewGPU?.batch?.skinnedTeam===true,active:[...active],hit:h?{x:box.x+h.x*box.width/W,y:box.y+h.y*box.height/H}:null,offBall:offBallReceipt(),record:e?{result:e.result,gain:e.gain,epa:e.epa?.value,release:e.release,type:e.type,i:e.i,reason:e.deadReason,attempt:e.catchAttempt??null,contact:e.passContact??null,executionChance:e.executionChance??null}:null};};
"""
def play(b,root,w,h,three,shot,helmet=False):
 raw=(root/'index.html').read_text();i=raw.rindex('})();');hook=HOOK.replace('1.75',str(shot['release'])).replace('h.i===2','h.i==='+str(shot['receiver']));html=raw[:i]+hook+raw[i:]
 c=b.new_context(viewport={'width':w,'height':h},is_mobile=True,has_touch=True,device_scale_factor=2,service_workers='block')
 def route(q):
  if not q.request.url.startswith(BASE):return q.abort()
  f=urlsplit(q.request.url[len(BASE):]).path or 'index.html'
  try:q.fulfill(body=html if f=='index.html' else (root/f).read_bytes(),content_type=mimetypes.guess_type(f)[0] or 'application/octet-stream')
  except OSError:q.abort()
 c.route('**/*',route);p=c.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.clock.set_fixed_time(datetime(2026,12,25,18,tzinfo=timezone.utc))
 p.goto(BASE+('?engine2=1&engine2surface=shared&engine2mesh=resident&engine2asset=skinnedteam' if three else ''),wait_until='domcontentloaded')
 boot=p.evaluate('setup()');assert boot['seed']==2745429000 and boot['scenario']=='VERTICALS' and boot['cover']=='Cover 9',boot
 if helmet:p.locator('#vcam').tap()
 p.evaluate('arm()');p.get_by_role('button',name='SNAP BALL',exact=True).tap()
 p.wait_for_function("view().ready&&view().phase==='live'",timeout=40000)
 pre=p.evaluate('hud()');assert not pre['visible'],pre
 if helmet:
  p.locator('#vfield').scroll_into_view_if_needed();box=p.locator('#vfield').bounding_box();session=c.new_cdp_session(p)
  x=box['x']+box['width']*.5;y=box['y']+box['height']*.5
  session.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x,'y':y}]})
  for j in range(1,7):session.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':x+.3*box['width']*j/6,'y':y}]})
  session.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
  target=p.locator('#vtargets button[data-receiver="'+str(shot['receiver'])+'"]');target.tap()
 else:
  p.locator('#vfield').scroll_into_view_if_needed();hit=p.evaluate('view()')['hit'];assert hit,hit;p.touchscreen.tap(hit['x'],hit['y'])
 p.wait_for_function("view().phase==='choose'&&view().pick==="+str(shot['receiver']))
 p.wait_for_timeout(300);assert abs(p.evaluate('view()')['t']-shot['release'])<1e-8
 p.locator('#vactions [data-pass-style='+shot['type']+']').tap();p.evaluate('releaseClock()')
 p.wait_for_function("view().yacReady&&view().phase==='yac'",timeout=40000)
 mid=p.evaluate('hud()');assert mid['visible'] and mid['label']==shot['label'] and mid['pointer']=='none',mid
 if w==390 and h==844 and three and shot['label']=='CAUGHT':p.locator('#pg5 .broadcast').first.screenshot(path=str(Path(os.environ['AUDIT_OUTPUT']).parent/('before.png' if str(root).endswith('exact') else 'after.png')))
 p.evaluate("releaseClock()");p.wait_for_function("view().phase==='post'",timeout=40000)
 r=p.evaluate('view()');assert abs(r['record']['release']-shot['release'])<1e-8 and r['record']['i']==shot['receiver'] and r['record']['type']==shot['type'] and r['record']['result']==shot['result'],r
 assert not three or r['skinned'],r;assert (r['active'] in [['gpu-helmet'],['canvas-helmet']] if helmet else r['active']==['gpu-engine2-preview' if three else 'gpu-field']),r
 post=p.evaluate('hud()');assert post['visible'],post
 p.get_by_role('button',name='Compare every throw',exact=True).tap()
 assert p.get_by_role('region',name='Every throw at your release').locator('button[data-pass-type]').count()==15
 assert p.evaluate('view()')['record']==r['record'];assert p.evaluate('view()')['offBall']==r['offBall'];assert not p.evaluate('hud()')['visible']
 p.get_by_role('button',name='BACK TO GRADE').tap();p.get_by_role('button',name=('NEXT DRIVE' if shot['result']=='INTERCEPTION' else 'NEXT SNAP'),exact=True).tap();p.wait_for_function("view().phase==='pre'")
 assert not errors,errors
 assert not p.evaluate('hud()')['visible'];c.close();return {'play':r,'pre':pre,'mid':mid,'post':post}
if __name__=='__main__':
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  rows=[]
  catch={'release':1.75,'receiver':2,'type':'lob','label':'CAUGHT','result':'COMPLETE'}
  pick={'release':1.5,'receiver':1,'type':'touch','label':'INTERCEPTION','result':'INTERCEPTION'}
  helmet_catch={'release':1.75,'receiver':4,'type':'bullet','label':'CAUGHT','result':'COMPLETE'}
  cases=[(320,658,False,catch,False),(390,844,True,catch,False),(844,390,False,catch,False),(390,844,False,pick,False),(390,844,False,helmet_catch,True)]
  for w,h,three,shot,helmet in ([(667,375,False,catch,False)] if os.environ.get('SMALL_LAND_ONLY') else cases[-1:] if os.environ.get('HELMET_ONLY') else cases[3:] if os.environ.get('TAIL_ONLY') else cases+[(667,375,False,catch,False)]):
   a=play(b,Path(os.environ['BASELINE_REPO']),w,h,three,shot,helmet);z=play(b,ROOT,w,h,three,shot,helmet)
   assert a['play']['record']==z['play']['record'] and a['play']['offBall']==z['play']['offBall'],(a,z)
   for key in ['mid','post']:
    assert a[key]['visible'] and z[key]['visible'] and a[key]['label']==z[key]['label'] and a[key]['detail']==z[key]['detail'],(a,z)
    assert a[key]['overlap']>0 and z[key]['overlap']==0 and z[key]['parent']=='vpocket' and z[key]['pressure']=='hidden',(a,z)
    assert abs(a[key]['arena']['w']-z[key]['arena']['w'])<.1 and abs(a[key]['arena']['h']-z[key]['arena']['h'])<.1,(a,z)
   print(json.dumps({'width':w,'height':h,'three':three,'helmet':helmet,'shot':shot,'before':a,'after':z}),flush=True);rows.append({'width':w,'height':h,'three':three,'helmet':helmet,'shot':shot,'before':a,'after':z})
  Path(os.environ['AUDIT_OUTPUT']).write_text(json.dumps(rows,indent=2));b.close()
