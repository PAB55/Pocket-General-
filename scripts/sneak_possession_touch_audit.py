"""Actual touch paired QB sneak, renderer and worker/fallback parity; no NFL spatial claim."""
import os,json,math
from pathlib import Path
from playwright.sync_api import sync_playwright
import engine2_modern_art_touch_audit as s
root=Path(__file__).resolve().parents[1];base=Path(os.environ['BASELINE_ROOT']);out=Path(os.environ['AUDIT_DIR']);out.mkdir(parents=True,exist_ok=True)
s.HOOK+='''
window.sneakAudit=()=>({phase,t,record:record&&structuredClone(record),initial:frameAt(0),mesh:designedRunMesh(),qbFirst:[qpos(0),qpos(.12-DT),qpos(.12)],dt:DT,stats:structuredClone(sessionStats),rating:gameRating(sessionStats),team:engine2PreviewGPU?.batch?.skinnedTeam===true,perf:PGPerf.snapshot()});
window.forceSneakFallback=()=>{const req=requestTrajectory;requestTrajectory=function(input,commit,fail,job){if(job?.kind==='run')return false;return req(input,commit,fail,job);};};
'''
def play(b,w,three,repo,concept,direction,choice=None,force=False):
 query='?drive3d=1&drivepacing=fixed&engine2camera=classic&'+('engine2surface=shared&engine2mesh=resident&engine2asset=skinnedteam' if three else 'engine2surface=regular')
 c,p,err=s.create(b,w,query,repo);btn=lambda n:p.get_by_role('button',name=n,exact=True)
 if three:p.wait_for_function("residentStats().team&&residentStats().stats.skinActors===22")
 if force:p.evaluate('forceSneakFallback()')
 p.wait_for_function("freezeTest().phase==='pre'&&freezeTest().settled")
 for x in ['RUN BALL','QUARTERBACK',concept,direction]:btn(x).tap()
 start=p.evaluate('sneakAudit()');assert start['phase']=='pre' and start['mesh']
 p.evaluate('PGPerf.reset()')
 btn('SNAP BALL').tap()
 if choice:
  btn(choice).wait_for(timeout=30000)
  frozen=p.evaluate('sneakAudit()');p.wait_for_timeout(250);assert p.evaluate('sneakAudit()')['t']==frozen['t'];btn(choice).tap()
 btn('TEACH TAPE').wait_for(timeout=45000)
 v=p.evaluate('sneakAudit()');rec=v['record'];assert rec['result']==('HANDOFF' if choice=='GIVE TO RB' else 'QB RUN') and len(rec['runFrames'])>=2
 f=rec['runFrames'];delta=None
 if concept=='QB SNEAK':
  a,z=start['qbFirst'][1:3];r0,r1=f[0]['runner'],f[1]['runner'];dt=start['dt']
  assert abs(rec['catchAt']-.12)<1e-8,(rec['catchAt'],start['mesh'])
  assert math.hypot(r0['x']-z['x'],r0['z']-z['z'])<1e-8,(r0,z)
  delta=math.hypot((r1['x']-r0['x'])/dt-(z['x']-a['x'])/dt,(r1['z']-r0['z'])/dt-(z['z']-a['z'])/dt)
  for row,frame in zip(rec['runContactFrames'],f):
   for i,j in row:
    o=frame['rx']+frame['ol'];d=frame['cv']+frame['ru'];assert math.hypot(o[i]['x']-d[j]['x'],o[i]['z']-d[j]['z'])<1.700001
 btn('TEACH TAPE').tap();p.wait_for_function("freezeTest().phase==='film'");p.locator('#vtapeadvanced').tap()
 slide=p.locator('#vscrub');slide.evaluate('(e)=>{e.value="280";e.dispatchEvent(new Event("input"))}');film=p.evaluate('sneakAudit()')
 slide.evaluate('(e)=>{e.value="850";e.dispatchEvent(new Event("input"));e.value="280";e.dispatchEvent(new Event("input"))}');repeat=p.evaluate('sneakAudit()')
 assert film['t']==repeat['t'] and film['record']==repeat['record']==rec
 btn('BACK TO GRADE').tap();btn('NEXT SNAP').tap();p.wait_for_function("freezeTest().phase==='pre'&&freezeTest().settled")
 assert not err,err
 c.close();return {'initial':start['initial'],'qbFirst':start['qbFirst'],'mesh':start['mesh'],'record':rec,'stats':v['stats'],'rating':v['rating'],'delta':delta,'worker':v['perf'].get('workerCommit')}
def exact(a,b,keys):
 for k in keys:assert a[k]==b[k],k
keys=['initial','qbFirst','mesh','record','stats','rating','delta']
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
 results={}
 for direction in ['LEFT','RIGHT']:
  a=play(b,320,False,base,'QB SNEAK',direction);c=play(b,320,False,root,'QB SNEAK',direction)
  d=play(b,390,True,root,'QB SNEAK',direction);f=play(b,320,False,root,'QB SNEAK',direction,force=True)
  exact(c,d,keys);exact(c,f,keys)
  assert a['initial']==c['initial'] and a['mesh']==c['mesh']
  assert a['delta']>16/60 and c['delta']<=16/60+1e-6
  results[direction]={'baseline':a,'candidate':c,'3d':d,'fallback':f}
  print(json.dumps({'direction':direction,'baselineDelta':a['delta'],'candidateDelta':c['delta'],'gainOld':a['record']['gain'],'gainNew':c['record']['gain'],'mesh':c['record']['catchAt'],'epa':c['record']['epa'],'worker':c['worker'],'allExact':True}),flush=True)
 for concept,direction,choice in [('QB DRAW','RIGHT',None),('ZONE READ','LEFT','QB KEEP'),('POWER READ','RIGHT','GIVE TO RB')]:
  a=play(b,320,False,base,concept,direction,choice);c=play(b,320,False,root,concept,direction,choice)
  exact(a,c,keys);results[concept]={'baseline':a,'candidate':c};print(json.dumps({'control':concept,'choice':choice,'exact':True}),flush=True)
 (out/'sneak-touch-results.json').write_text(json.dumps(results))
 print('PASS actual standard/weighted team/fallback, 2 directions, reverse Film, next snap, 3 unchanged controls',flush=True);b.close()
