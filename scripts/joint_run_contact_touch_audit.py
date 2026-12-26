"""Actual mobile-sized Coach runs; deterministic shared physics, contact receipt and fallback."""
import os,json,math,time
from pathlib import Path
from playwright.sync_api import sync_playwright
import engine2_modern_art_touch_audit as s
root=Path(__file__).resolve().parents[1];base=Path(os.environ['BASELINE_ROOT']);out=Path(os.environ['AUDIT_DIR']);out.mkdir(parents=True,exist_ok=True)
s.HOOK+='''
window.jointAudit=()=>({phase,t,record:record&&{result:record.result,gain:record.gain,reason:record.deadReason,mesh:record.catchAt,end:record.end,epa:record.epa,score:record.score,frames:record.runFrames,blocks:record.runContactFrames,concept:record.runConcept},initial:frameAt(0),stats:structuredClone(sessionStats),rating:gameRating(sessionStats),backend:performanceBackend(),perf:PGPerf.snapshot()});
window.forceJointFallback=()=>{const req=requestTrajectory;requestTrajectory=function(input,commit,fail,job){if(job?.kind==='run')return false;return req(input,commit,fail,job);};};
'''
cases=[('ZONE','INSIDE ZONE','RIGHT'),('ZONE','OUTSIDE ZONE','LEFT'),('GAP','POWER','RIGHT'),('GAP','COUNTER','LEFT')]
def geometry(frames):
 lowest=1e9;severe=0
 for f in frames:
  for actors in [f['rx']+f['ol'],f['cv']+f['ru']]:
   for i,a in enumerate(actors):
    for b in actors[i+1:]:
     gap=math.hypot(a['x']-b['x'],a['z']-b['z']);lowest=min(lowest,gap);severe+=gap<.35
 return {'lowest':lowest,'severe':severe}
def play(b,w,three,repo,label,force=False,play_cases=None):
 play_cases=play_cases or cases
 query='?drive3d=1&drivepacing=fixed&engine2camera=classic&'+('engine2surface=shared&engine2mesh=resident&engine2asset=skinnedteam' if three else 'engine2surface=regular')
 c,p,err=s.create(b,w,query,repo);btn=lambda a:p.get_by_role('button',name=a,exact=True)
 if three:p.wait_for_function("residentStats().team&&residentStats().stats.skinActors===22")
 if force:p.evaluate('forceJointFallback()')
 rows=[]
 for idx,(family,call,direction) in enumerate(play_cases):
  p.wait_for_function("freezeTest().phase==='pre'&&freezeTest().settled")
  p.evaluate('PGPerf.reset()')
  for name in ['RUN BALL',family,call,direction]:btn(name).tap()
  initial=p.evaluate('jointAudit()')['initial'];btn('SNAP BALL').tap()
  p.wait_for_function("freezeTest().phase==='post'",timeout=45000)
  a=p.evaluate('jointAudit()');r=a['record'];assert r['result']=='HANDOFF' and len(r['frames'])==len(r['blocks']),r
  shape=geometry(r['frames']);assert not any((not math.isfinite(float(q))) for q in [r['gain'],r['end'],r['mesh'],r['epa']['value']])
  if label!='baseline':assert shape['severe']==0,(call,direction,shape)
  for tr,frame in zip(r['blocks'],r['frames']):
   for i,j in tr:
    x=frame['rx']+frame['ol'];y=frame['cv']+frame['ru'];assert math.hypot(x[i]['x']-y[j]['x'],x[i]['z']-y[j]['z'])<1.700001
  btn('TEACH TAPE').tap();p.wait_for_function("freezeTest().phase==='film'");p.locator('#vtapeadvanced').tap()
  slide=p.locator('#vscrub');slide.evaluate('(e)=>{e.value="450";e.dispatchEvent(new Event("input"))}');t0=p.evaluate('jointAudit()');slide.evaluate('(e)=>{e.value="850";e.dispatchEvent(new Event("input"));e.value="450";e.dispatchEvent(new Event("input"))}');t1=p.evaluate('jointAudit()');assert t0['t']==t1['t'] and t0['record']==t1['record']
  if label!='baseline' and idx==2:p.locator('.broadcast').screenshot(path=str(out/f'{label}-{w}-{three}-power.png'))
  rows.append({'record':r,'initial':initial,'stats':a['stats'],'rating':a['rating'],'geometry':shape,'perf':a['perf']})
  print(json.dumps({'label':label,'w':w,'three':three,'fallback':force,'call':call,'gain':r['gain'],'mesh':r['mesh'],'EPA':r['epa']['value'],'geometry':shape,'frame':a['perf'].get('frameInterval'),'physics':a['perf'].get('workerCommit')}),flush=True)
  btn('BACK TO GRADE').tap()
  if idx<len(play_cases)-1:btn('NEXT SNAP').tap()
 assert not err,err;c.close();return rows
if __name__=='__main__':
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
  results={}
  for w,three in [(320,False),(390,True)]:
   # The new outcomes deliberately affect the next drive context. Pair each
   # concept as the first snap of its own identical diagnostic drive.
   a=[];c=[]
   for case in cases:
    x=play(b,w,three,base,'baseline',play_cases=[case])[0];y=play(b,w,three,root,'candidate',play_cases=[case])[0]
    assert x['initial']==y['initial'] and x['record']['mesh']==y['record']['mesh'],case
    a.append(x);c.append(y)
   results[str(w)]={'baseline':a,'candidate':c}
  if os.getenv('WITH_FALLBACK','1')=='1':
   f=[play(b,320,False,root,'fallback',True,[case])[0] for case in cases]
   for x,y in zip(results['320']['candidate'],f):
    for k in ['record','initial','stats','rating']:assert x[k]==y[k],k
   results['fallback']=f
  for x,y in zip(results['320']['candidate'],results['390']['candidate']):
   for k in ['record','initial','stats','rating']:assert x[k]==y[k],k
  if os.getenv('CONSECUTIVE','1')=='1':
   seq320=play(b,320,False,root,'consecutive');seq390=play(b,390,True,root,'consecutive')
   for x,y in zip(seq320,seq390):
    for k in ['record','initial','stats','rating']:assert x[k]==y[k],k
   results['consecutive']={320:seq320,390:seq390}
  (out/'actual-results.json').write_text(json.dumps(results));print('MATCHED actual standard/3D/fallback; no severe overlap; unchanged mesh; actual EPA and stats agree.',flush=True)
  b.close()
