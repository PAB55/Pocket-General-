"""Exact actual Dynasty captured formation replay via mobile-sized touch.
User save is never used; pre-snap geometry is pinned only in isolated test.
Pinned actual roster test inputs; optional full capture via AUDIT_INPUT."""
import json,mimetypes,os
from pathlib import Path
from datetime import datetime,timezone
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1];base='https://pab55.github.io/Pocket-General-/'
rows=json.loads(Path(os.environ.get('AUDIT_INPUT',root/'scripts/fixtures/broken-wrap-cooldown.json')).read_text())
raw=(root/'index.html').read_text();i=raw.rindex('})();')
hook="""
window.wrapSetup=async(row)=>{await loadCalibration();await requestRosters();const club=ensureRoster(makeCamp('dynasty',1,[],row.team));campaigns.dynasty=club;beginCampaign('dynasty');club.coachRole='both';club.next={...row.state};restoreCampaign();settlePreShift();preShift=null;preState=structuredClone(row.input.preState);buildSim();draw();window.wrapCommits=0;window.wrapFallback=0;window.wrapInput=null;
 const old=snap;snap=()=>{window.wrapInput=structuredClone(simulationInput());old();};
 const rr=requestTrajectory;requestTrajectory=(input,success,fail,job)=>rr(input,(data,ms)=>{if(job?.kind==='run'&&validPhysicsResult(data,'run',job.event))window.wrapCommits++;success(data,ms);},fail,job);
 const oldRun=runAfterCatch;runAfterCatch=e=>{window.wrapFallback++;return oldRun(e);};
 return {team:club.team,seed:seedPlay,scheme:s[5]};
};
let activeBackends=new Set();const originalDraw=draw;draw=function(){const x=originalDraw();if(['live','yac','scramble'].includes(phase))activeBackends.add(performanceBackend());return x;};
window.wrapState=()=>({phase,backend:performanceBackend(),active:[...activeBackends],skinned:engine2PreviewGPU?.batch?.skinnedTeam===true,record:record&&{result:record.result,gain:record.gain,reason:record.deadReason,end:record.end,broken:record.brokenTackles,epa:record.epa?.value,runConcept:record.runConcept},commit:wrapCommits,fallback:wrapFallback,input:wrapInput&&{seed:wrapInput.seedPlay,preState:wrapInput.preState,scheme:wrapInput.s[5],calledRun:wrapInput.calledRun}});
"""
html=raw[:i]+hook+raw[i:]
config=os.getenv('WRAP_CONFIG','normal');gpu=config=='team3d';fallback=config=='fallback'
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'] if gpu else ['--disable-gpu','--no-sandbox'])
 for width,height in ([(390,844)] if config!='normal' else [(320,658),(390,844)]):
  for idx,name,group,dir,expected in ([(42,'TOSS','PERIMETER','LEFT',9)] if config!='normal' else [(42,'TOSS','PERIMETER','LEFT',9),(243,'OUTSIDE ZONE','ZONE','RIGHT',5),(0,'INSIDE ZONE','ZONE','LEFT',1),(42,'ZONE READ','QUARTERBACK','LEFT',None),(42,'QB POWER','QUARTERBACK','RIGHT',None)]):
   row=rows[idx] if isinstance(rows,list) else rows[str(idx)];c=b.new_context(viewport={'width':width,'height':height},is_mobile=True,has_touch=True,service_workers='block')
   req=[]
   def route(q):
    if not q.request.url.startswith(base):return q.abort()
    f=urlsplit(q.request.url[len(base):]).path or 'index.html'
    if f=='engine/simulation-worker.js':req.append(q.request.url)
    try:q.fulfill(body=html if f=='index.html' else (root/f).read_bytes(),content_type=mimetypes.guess_type(f)[0] or 'application/octet-stream')
    except OSError:q.abort()
   c.route('**/*',route);p=c.new_page();err=[];p.on('pageerror',lambda e:err.append(str(e)));p.clock.set_fixed_time(datetime(2026,12,24,20,tzinfo=timezone.utc))
   p.goto(base+('?engine2=1&engine2surface=shared&engine2mesh=resident&engine2asset=skinnedteam' if gpu else ''),wait_until='domcontentloaded');setup=p.evaluate('wrapSetup',row)
   if gpu:p.wait_for_function("wrapState().backend==='gpu-engine2-preview'&&wrapState().skinned",timeout=30000)
   if fallback:p.evaluate("()=>{const old=Worker.prototype.postMessage;Worker.prototype.postMessage=function(m,...a){if(m?.job?.kind==='run')return;return old.call(this,m,...a)}}")
   assert setup['seed']==row['input']['seedPlay'] and setup['scheme']==row['input']['s'][5],setup
   button=lambda n:p.get_by_role('button',name=n,exact=True)
   for opt in ['RUN BALL',group,name,dir]:button(opt).tap()
   button('SNAP BALL').tap()
   if name=='ZONE READ':button('QB KEEP').tap()
   button('TEACH TAPE').wait_for(timeout=40000)
   out=p.evaluate('wrapState()');r=out['record']
   assert r and r['result']==('QB RUN' if name in ('ZONE READ','QB POWER') else 'HANDOFF') and isinstance(r['epa'],(float,int)),out
   if expected is not None:assert r['gain']==expected,(name,expected,out)
   assert out['input']['preState']==row['input']['preState'] and out['input']['calledRun']['name']==name,out
   assert (out['commit']==0 and out['fallback']==1) if fallback else (out['commit']>=1 and out['fallback']==0),(out,req)
   if gpu:assert out['active']==['gpu-engine2-preview'] and out['skinned'],out
   button('TEACH TAPE').tap();p.wait_for_function("wrapState().phase==='film'")
   assert p.evaluate('wrapState().record')==r
   assert not err,err
   print(json.dumps({'width':width,'case':idx,'concept':name,'record':r,'workerCommit':out['commit'],'fallback':out['fallback'],'config':config,'active':out['active'],'film':True,'errors':err}),flush=True);c.close()
 b.close()
