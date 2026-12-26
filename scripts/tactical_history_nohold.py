"""One real unheld matched pass pacing comparison per width and transition counters."""
import os,json,sys
from pathlib import Path
from playwright.sync_api import sync_playwright
import engine2_modern_art_touch_audit as s
BASE=Path(sys.argv[1]);CAND=Path(__file__).resolve().parents[1];OUT=Path(os.environ['AUDIT_DIR'])
s.HOOK+='''window.auditMidfield=()=>{driveSpot=35;prep();};let transitionRows=[],histConstructors=[];const yawFactory=window.PGTacticalLocomotion.createTrack,footFactory=window.PGEngine2GroundContacts.create;window.PGTacticalLocomotion.createTrack=function(roles,read,contact,gait,prefix){histConstructors.push({kind:'yaw',phase,t,seed:prefix?.length||0});return yawFactory(roles,read,contact,gait,prefix);};window.PGEngine2GroundContacts.create=function(roles,read,motion,prefix){histConstructors.push({kind:'foot',phase,t,seed:prefix?.length||0});return footFactory(roles,read,motion,prefix);};const trackAtOriginal=tacticalTrackAt;tacticalTrackAt=function(at,e,run){const n=histConstructors.length,start=performance.now(),r=trackAtOriginal(at,e,run);if(histConstructors.length!==n)transitionRows.push({phase,t:at,ms:performance.now()-start,constructors:histConstructors.slice(n)});return r;};window.historyReset=()=>{transitionRows=[];histConstructors=[];};window.historyReceipt=()=>transitionRows;'''
def run(b,repo,w,three,label):
 q='?drive3d=1&drivepacing=fixed&engine2camera=classic&'+('engine2surface=shared&engine2mesh=resident&engine2asset=skinnedteam' if three else 'engine2surface=regular');c,p,err=s.create(b,w,q,repo);btn=lambda x:p.get_by_role('button',name=x,exact=True)
 if three:p.wait_for_function("residentStats().team&&residentStats().stats.skinActors===22")
 rows=[];p.evaluate('PGPerf.reset()');p.evaluate('historyReset()')
 for i in range(3):
  p.evaluate('auditMidfield()');p.wait_for_function("freezeTest().phase==='pre'&&freezeTest().settled")
  for key in ['CALL PASS','SLANTS']:btn(key).tap()
  btn('SNAP BALL').tap();p.wait_for_function("freezeTest().phase==='live'&&freezeTest().t>=.95",timeout=20000);p.locator('#vtargets [data-receiver="1"]').tap(timeout=5000);p.wait_for_function("freezeTest().phase==='choose'",timeout=10000);p.locator('#vactions [data-pass-style=touch]').tap();p.wait_for_function("freezeTest().phase==='post'",timeout=40000)
  r=p.evaluate('freezeTest()');assert r['record']['i']==1 and r['record']['type']=='touch',r;expected='gpu-engine2-preview' if three else 'gpu-field';assert r['active']==[expected],r['active'];rows.append({'record':r['record'],'active':r['active']})
  if i<2:btn('NEXT SNAP').tap();p.wait_for_function("freezeTest().phase==='pre'&&freezeTest().settled")
 perf=p.evaluate('PGPerf.snapshot()');history=p.evaluate('historyReceipt()');print(label,w,json.dumps({'frame':perf['frameInterval'],'draw':perf['draw'],'submit':perf['previewStages']['submit'],'surfaces':perf['surfaces'],'flightTransitions':[x for x in history if x['phase'] in ('flight','yac')],'release':[r['record']['release'] for r in rows]}),flush=True);assert not err,err;c.close();return {'rows':rows,'perf':perf,'history':history}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
 for w,three in [(320,False),(390,True)]:
  result={}
  for label in (['base','candidate'] if w==320 else ['candidate','base']):result[label]=run(b,BASE if label=='base' else CAND,w,three,label);(OUT/f'nohold-{w}-{label}.json').write_text(json.dumps(result[label],indent=2))
  assert any(c['seed']>0 for x in result['candidate']['history'] if x['phase']=='flight' for c in x['constructors']);(OUT/f'nohold-{w}.json').write_text(json.dumps(result,indent=2));print('MATCHED scenario/target/style pacing comparison',w,flush=True)
 b.close()
