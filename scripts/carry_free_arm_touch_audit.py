"""Actual roster-pinned play, real touchscreen Freeze / pass / Film / next.
Instrumentation reads the renderer's arm endpoints, never changes simulation.
"""
import json,mimetypes,os
from datetime import datetime,timezone
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
ROOT=Path(os.environ.get('CANDIDATE_REPO',Path(__file__).resolve().parents[1]))
BASE='https://pab55.github.io/Pocket-General-/'
HOOK="""
let witness=null,armed=false,ready=false,yacReady=false,active=new Set(),samples=[],targetTime=null;
const orig=pickScenario,origDraw=draw;
pickScenario=(key,state)=>witness?generateScenario(hash32('role-holdout:'+witness.seed),{...state,coverage:witness.scheme,rush:witness.rush}):orig(key,state);
window.setup=async()=>{await loadCalibration();await requestRosters();const club=ensureRoster(makeCamp('dynasty',1,[],FIX.team));campaigns.dynasty=club;beginCampaign('dynasty');club.coachRole='both';witness={scheme:FIX.scheme,rush:4,seed:FIX.key};club.next={spot:FIX.spot,down:FIX.down,need:FIX.need,n:15};club.pending=false;restoreCampaign();const match=Array.from({length:100},(_,j)=>j).find(j=>hash32(scenarioKey(j)+':'+scenarioInfo.id)===FIX.seed);if(match!==undefined){club.next.n=match;restoreCampaign();}settlePreShift();preShift=null;return {seed:seedPlay,scenario:s[0],cover:s[5],id:scenarioInfo.id};};
startReferenceRequest=()=>{cancelReferenceRequest();};
window.__armWitness=(kind,side,m,a,b,p)=>{if(phase!=='yac'||targetTime==null||Math.abs(t-targetTime)>1e-6||!m.carry)return;
 samples.push({kind,side,time:t,weight:m.carryFreeWeight||0,hand:a,elbow:b,world:p,pace:m.pace,plant:m.plant,carryFree:m.carryFree||0});};
window.hook3D=()=>{const api=window.PGEngine2SkinnedQB,orig=api.retargetArms;api.retargetArms=function(r,e,index,data){const z=orig(r,e,index,data);if(phase==='yac'&&targetTime!=null&&Math.abs(t-targetTime)<1e-6&&data?.action?.owner===index&&e.role==='SKILL')samples.push({kind:'weighted',time:t,weight:api.carrierFreeArmWeight?.(z,e,index,data)||0,carryFree:e.carryFree||0,left:z.limbs[0],right:z.limbs[1],ball:z.ballPoint,pelvis:z.pelvis,torso:z.torso,head:z.head,world:[data.xy[2*index],data.xy[2*index+1]]});return z;};};
draw=function(){const v=origDraw();if(['live','flight','yac','scramble'].includes(phase))active.add(performanceBackend());if(armed&&!ready&&phase==='live'&&!physicsPending&&t>=FIX.release){ready=true;t=FIX.release;playbackStamp=performance.now()+100000;origDraw();}if(!yacReady&&phase==='yac'&&flight?.catchAt!=null&&t>=flight.catchAt+.40){yacReady=true;t=flight.catchAt+.40;playbackStamp=performance.now()+100000;origDraw();}return v;};
window.arm=()=>{armed=true;ready=false;yacReady=false;active.clear();};window.releaseClock=()=>{targetTime=null;playbackStamp=performance.now();};
window.sampleAt=offset=>{samples=[];targetTime=flight.catchAt+offset;t=targetTime;playbackStamp=performance.now()+100000;draw();return targetTime;};
window.readSample=()=>samples;
window.view=()=>{const e=record,box=cv.getBoundingClientRect(),h=hits.filter(h=>h.i===FIX.receiver&&availableReceiver(h.i,t)).at(-1);return {ready,yacReady,phase,t,pick,release,seed:seedPlay,backend:performanceBackend(),skinned:engine2PreviewGPU?.batch?.skinnedTeam===true,active:[...active],hit:h?{x:box.x+h.x*box.width/W,y:box.y+h.y*box.height/H}:null,record:e?{result:e.result,gain:e.gain,end:e.end,epa:e.epa?.value,release:e.release,type:e.type,i:e.i,reason:e.deadReason,attempt:e.catchAttempt??null,contact:e.passContact??null,executionChance:e.executionChance??null,airFrames:e.airFrames?.length,runFrames:e.runFrames?.length}:null};};
"""
LAR={'team':'LAR','scheme':'Cover 4','key':'LAR:4:0','spot':34,'down':2,'need':9,'seed':1279698519,'scenario':'HOSS','id':'SIM-x4rvu6','receiver':2,'type':'lob','release':1.75,'gain':46,'offsets':[.40,.55,.70,.85,1.0,1.15],'swipe':-.18}
SF={'team':'SF','scheme':'Cover 9','key':'SF:7:1','spot':72,'down':3,'need':7,'seed':2745429000,'scenario':'VERTICALS','id':'SIM-fl438c','receiver':4,'type':'bullet','release':1.75,'gain':17,'offsets':[.40,.50,.60],'swipe':.3,'protected':True}
def play(b,root,w,h,three,shot,helmet=False):
 raw=(root/'index.html').read_text()
 # Read actual emitted limb endpoints with observational code at the existing renderer sites.
 if not three:
  text='let ax=side*6*(axes?axes.rx:1)+lean,ay=-11-bob+crouch+(axes?side*6*axes.ry:0),elbowX=mix(ax,handX,.5)+side*.65,elbowY=mix(ay,handY,.5)+1.1;'
  assert raw.count(text)==1
  raw=raw.replace(text,text+"window.__armWitness?.('standard',side,m,[handX,handY],[elbowX,elbowY],p);")
  text='segment(elbow,shoulderJoint,.065*size,.07*size,.095*size,.09*size,u.jersey,u.trim);'
  assert raw.count(text)==1
  raw=raw.replace(text,"window.__armWitness?.('helmet',sign,m,hand,elbow,p);"+text)
 i=raw.rindex('})();');html=raw[:i]+'const FIX='+json.dumps(shot)+';'+HOOK+raw[i:]
 c=b.new_context(viewport={'width':w,'height':h},is_mobile=True,has_touch=True,device_scale_factor=2,service_workers='block')
 def route(q):
  if not q.request.url.startswith(BASE):return q.abort()
  f=urlsplit(q.request.url[len(BASE):]).path or 'index.html'
  try:q.fulfill(body=html if f=='index.html' else (root/f).read_bytes(),content_type=mimetypes.guess_type(f)[0] or 'application/octet-stream')
  except OSError:q.abort()
 c.route('**/*',route);p=c.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.clock.set_fixed_time(datetime(2026,12,25,18,tzinfo=timezone.utc))
 p.goto(BASE+('?engine2=1&engine2surface=shared&engine2mesh=resident&engine2asset=skinnedteam' if three else ''),wait_until='domcontentloaded')
 boot=p.evaluate('setup()');assert boot=={k:shot[k] for k in ['seed','scenario','cover','id'] if k!='cover'}|{'cover':shot['scheme']},boot
 if three:
  p.wait_for_function("view().skinned");p.evaluate('hook3D()')
 if helmet:p.locator('#vcam').tap()
 p.evaluate('arm()');p.get_by_role('button',name='SNAP BALL',exact=True).tap()
 p.wait_for_function("view().ready&&view().phase==='live'",timeout=45000)
 if helmet:
  p.locator('#vfield').scroll_into_view_if_needed();box=p.locator('#vfield').bounding_box();session=c.new_cdp_session(p)
  x=box['x']+box['width']*.5;y=box['y']+box['height']*.5
  session.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x,'y':y}]})
  for j in range(1,7):session.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':x+shot['swipe']*box['width']*j/6,'y':y}]})
  session.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
  p.locator('#vtargets button[data-receiver="'+str(shot['receiver'])+'"]').tap()
 else:
  p.locator('#vfield').scroll_into_view_if_needed();hit=p.evaluate('view()')['hit'];assert hit,hit;p.touchscreen.tap(hit['x'],hit['y'])
 p.wait_for_function("view().phase==='choose'&&view().pick==="+str(shot['receiver']))
 p.wait_for_timeout(300);assert abs(p.evaluate('view()')['t']-shot['release'])<1e-8
 p.locator('#vactions [data-pass-style='+shot['type']+']').tap();p.evaluate('releaseClock()')
 p.wait_for_function("view().yacReady&&view().phase==='yac'",timeout=45000)
 rows=[]
 for offset in shot['offsets']:
  t=p.evaluate('sampleAt',offset)
  p.wait_for_function("readSample().length>= "+('1' if three else '2'),timeout=15000)
  sample=p.evaluate('readSample()')
  if three:s=sample[-1];assert s['kind']=='weighted';row=s
  else:
   sample=[v for v in sample if v['kind']==('helmet' if helmet else 'standard')]
   l=[v for v in sample if v['side']==-1];r=[v for v in sample if v['side']==1];assert l and r,sample
   row={'left':l[-1],'right':r[-1]}
  rows.append(row)
  if w==390 and three and offset==.85:p.locator('#pg5 .arena').first.screenshot(path=str(Path(os.environ['AUDIT_OUTPUT']).parent/('before-3d.png' if str(root).endswith('exact') else 'after-3d.png')))
 p.evaluate("releaseClock()");p.wait_for_function("view().phase==='post'",timeout=45000)
 r=p.evaluate('view()');assert r['record']['result']=='COMPLETE' and r['record']['gain']==shot['gain'] and r['record']['release']==shot['release'],r
 assert not three or r['skinned'],r
 assert (r['active'] in [['gpu-helmet'],['canvas-helmet']] if helmet else r['active']==['gpu-engine2-preview' if three else 'gpu-field']),r
 p.get_by_role('button',name='Compare every throw',exact=True).tap()
 assert p.get_by_role('region',name='Every throw at your release').locator('button[data-pass-type]').count()==15
 assert p.evaluate('view()')['record']==r['record']
 p.get_by_role('button',name='BACK TO GRADE').tap();p.get_by_role('button',name='NEXT SNAP',exact=True).tap();p.wait_for_function("view().phase==='pre'")
 assert not errors,errors
 c.close();return {'play':r,'samples':rows}
if __name__=='__main__':
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  rows=[]
  cases=[(320,658,False,LAR,False),(390,844,True,LAR,False),(390,844,False,LAR,True),(390,844,False,SF,True)]
  for w,h,three,shot,helmet in (cases[2:3] if os.environ.get('HELMET_OPEN_ONLY') else cases[-2:] if os.environ.get('HELMET_ONLY') else cases[:2] if os.environ.get('CORE_ONLY') else cases):
   a=play(b,Path(os.environ['BASELINE_REPO']),w,h,three,shot,helmet);z=play(b,ROOT,w,h,three,shot,helmet)
   assert a['play']['record']==z['play']['record'],(a,z)
   n=0
   for u,v in zip(a['samples'],z['samples']):
    if three:
     assert u['right']==v['right'] and u['ball']==v['ball'] and u['world']==v['world'] and u['pelvis']==v['pelvis'] and u['torso']==v['torso'] and u['head']==v['head']
     for k in ['foot','knee','hip','shoulder']:assert u['left'][k]==v['left'][k],(k,u,v)
     n+=int(u['left']['hand']!=v['left']['hand'])
    else:
     for k in ['hand','elbow','world','time']:assert u['right'][k]==v['right'][k],(k,u,v)
     n+=int(u['left']['hand']!=v['left']['hand'])
   print(json.dumps({'width':w,'three':three,'helmet':helmet,'changed':n,'before':a,'after':z}),flush=True)
   assert (n==0 if shot.get('protected') else n>0),(a,z)
   rows.append({'width':w,'three':three,'helmet':helmet,'changed':n,'before':a,'after':z})
  Path(os.environ['AUDIT_OUTPUT']).write_text(json.dumps(rows,indent=2))
  b.close()
