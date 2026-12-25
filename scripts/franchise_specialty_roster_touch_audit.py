"""Real touchscreen Dynasty throws and Film Room on installed modeled specialty shells."""
import json,mimetypes,os
from pathlib import Path
from datetime import datetime,timezone
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1];base='https://pab55.github.io/Pocket-General-/'
raw=(root/'index.html').read_text();i=raw.rindex('})();')
html=raw[:i]+"""
let roleForce=null;const originalRolePick=pickScenario;
pickScenario=(key,state)=>roleForce?generateScenario(hash32('role-touch-v1:'+roleForce.seed),{...state,coverage:roleForce.scheme,rush:4}):originalRolePick(key,state);
window.roleSetup=async()=>{
 await loadCalibration();await requestRosters();const club=ensureRoster(makeCamp('dynasty',1,[],'BUF'));campaigns.dynasty=club;beginCampaign('dynasty');club.coachRole='both';
 return {team:club.team,opponent:opponent(club)};
};
window.roleSelect=(scheme,n)=>{
 const saved=localStorage.getItem('pg-campaign-v1');roleForce={scheme,seed:scheme+':'+n};camp.next={spot:40,down:2,need:8,n};camp.pending=false;restoreCampaign();settlePreShift();preShift=null;
 if(saved!==localStorage.getItem('pg-campaign-v1'))throw Error('pre-snap save mutated');
 return {scheme:s[5],traits:structuredClone(scenarioInfo.defensiveTraits),note:specialtyPersonnelNote(scenarioInfo,s[5])};
};
let roleBackends=new Set();const originalRoleDraw=draw;
draw=function(){try{return originalRoleDraw();}finally{if(['live','flight','yac','scramble'].includes(phase))roleBackends.add(performanceBackend());}};
window.roleClear=()=>roleBackends.clear();
window.roleStatus=()=>({phase,t,backend:performanceBackend(),weighted:engine2PreviewGPU?.batch?.skinnedTeam===true,mesh:lastLive3DMesh,active:[...roleBackends],record:record?{result:record.result,release:record.release,i:record.i,type:record.type,epa:record.epa?.value??null}:null});
"""+raw[i:]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
 for w,weighted in [(320,False),(390,False),(390,True)]:
  ctx=b.new_context(viewport={'width':w,'height':844 if w==390 else 658},is_mobile=True,has_touch=True,device_scale_factor=2,service_workers='block')
  def route(q):
   if not q.request.url.startswith(base):return q.abort()
   f=urlsplit(q.request.url[len(base):]).path or 'index.html'
   try:q.fulfill(body=html if f=='index.html' else (root/f).read_bytes(),content_type=mimetypes.guess_type(f)[0] or 'application/octet-stream')
   except OSError:q.abort()
  ctx.route('**/*',route);p=ctx.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.clock.set_fixed_time(datetime(2026,12,25,18,tzinfo=timezone.utc))
  query='?engine2=1&engine2surface=shared&engine2mesh=resident&engine2asset=skinnedteam&engine2camera=classic' if weighted else ''
  p.goto(base+query,wait_until='domcontentloaded');assert p.evaluate('roleSetup()')['team']=='BUF'
  rows=[];schemes=['Cover 6','Cover 9','Tampa 2','Cover 1 Robber','Cover 3 Sim Pressure','Cover 3'] if not weighted else ['Cover 6','Cover 3 Sim Pressure']
  for n,scheme in enumerate(schemes):
   x=p.evaluate('([scheme,n])=>roleSelect(scheme,n)',[scheme,n])
   assert x['scheme']==scheme;x['positions']=[v['position'] for v in x['traits']['cv']];x['rush']=[v['position'] for v in x['traits']['ru']]
   if scheme=='Cover 6':assert x['positions'][4:]==['S','S','CB']
   if scheme=='Cover 9':assert x['positions'][3]=='CB' and x['positions'][4:]==['CB','S','S']
   if scheme=='Tampa 2':assert x['positions'][2]=='LB'
   if scheme=='Cover 1 Robber':assert x['positions'][5:]==['S','S']
   if scheme=='Cover 3 Sim Pressure':assert x['positions'][0]=='EDGE' and x['rush']==['DT','DT','EDGE','LB']
   if scheme=='Cover 3':assert not x['note']
   else:assert 'Not an observed NFL deployment.' in x['note']
   if weighted:p.wait_for_function("roleStatus().backend==='gpu-engine2-preview'&&roleStatus().weighted",timeout=20000)
   p.evaluate('roleClear()')
   btn=lambda name:p.locator('#vactions').get_by_role('button',name=name,exact=True)
   btn('SNAP BALL').tap();p.wait_for_function("roleStatus().phase==='live'&&roleStatus().t>=.6",timeout=17000)
   p.locator('#vtargets button[data-receiver="1"]').tap();p.locator('#vactions [data-pass-style=touch]').tap()
   btn('TEACH TAPE').wait_for(timeout=30000)
   status=p.evaluate('roleStatus()');assert status['record']['i']==1 and status['record']['type']=='touch' and status['record']['epa'] is not None
   assert status['active']==(['gpu-engine2-preview'] if weighted else ['gpu-field']),status
   btn('TEACH TAPE').tap()
   for _ in range(3):p.locator('#vtapenext').tap()
   p.locator('#vtapeadvanced').tap()
   film=p.locator('#vfilmnotes').inner_text()
   if x['note']:assert 'MODELED DEFENSIVE PERSONNEL' in film and x['note'] in film,film[:1000]
   else:assert 'MODELED DEFENSIVE PERSONNEL' not in film
   assert p.get_by_role('region',name='Every throw at your release').locator('button[data-pass-type]').count()==15
   btn('BACK TO GRADE').tap()
   rows.append({'scheme':scheme,'positions':x['positions'],'rush':x['rush'],'record':status['record'],'backend':status['active'],'note':x['note']})
   print(json.dumps({'width':w,'weighted':weighted,'scheme':scheme,'result':status['record']['result']}),flush=True)
  assert not errors,errors
  print(json.dumps({'width':w,'weighted':weighted,'rows':rows,'allActualTouch':True,'film15':True,'errors':errors}),flush=True)
  ctx.close()
 b.close()
