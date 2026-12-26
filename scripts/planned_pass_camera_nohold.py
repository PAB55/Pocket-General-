"""Actual no-clock-hold normal pass pacing, paired software browser only."""
import os,json,sys
from pathlib import Path
from playwright.sync_api import sync_playwright
import engine2_modern_art_touch_audit as s
BASE=Path(sys.argv[1]);CAND=Path(__file__).resolve().parents[1];OUT=Path(os.environ['AUDIT_DIR'])
s.HOOK+='''window.auditMidfield=()=>{driveSpot=35;prep();};window.auditCamera=()=>({depth:VIEW_YARDS,low:cameraLow});'''
def run(b,repo,w,three,label):
 q='?drive3d=1&drivepacing=fixed&engine2camera=classic&'+('engine2surface=shared&engine2mesh=resident&engine2asset=skinnedteam' if three else 'engine2surface=regular');c,p,err=s.create(b,w,q,repo);btn=lambda x:p.get_by_role('button',name=x,exact=True)
 if three:p.wait_for_function("residentStats().team&&residentStats().stats.skinActors===22")
 rows=[];p.evaluate('PGPerf.reset()')
 for i in range(3):
  p.evaluate('auditMidfield()');p.wait_for_function("freezeTest().phase==='pre'&&freezeTest().settled")
  for key in ['CALL PASS','SLANTS']:btn(key).tap()
  depth=p.evaluate('auditCamera().depth');btn('SNAP BALL').tap();p.wait_for_function("freezeTest().phase==='live'&&freezeTest().t>=.95",timeout=20000)
  # Real receiver command (no clock hold); measured release time may vary.
  p.locator('#vtargets [data-receiver="1"]').tap(timeout=5000);p.wait_for_function("freezeTest().phase==='choose'",timeout=10000);assert depth==p.evaluate('auditCamera().depth')
  p.locator('#vactions [data-pass-style=touch]').tap();p.wait_for_function("freezeTest().phase==='post'",timeout=40000)
  r=p.evaluate('freezeTest()');assert r['record']['i']==1 and r['record']['type']=='touch' and depth==p.evaluate('auditCamera().depth'),r;expected='gpu-engine2-preview' if three else 'gpu-field';assert r['active']==[expected],r['active'];rows.append({'depth':depth,'record':r['record'],'active':r['active']})
  if i<2:btn('NEXT SNAP').tap();p.wait_for_function("freezeTest().phase==='pre'&&freezeTest().settled")
 perf=p.evaluate('PGPerf.snapshot()');print(label,w,json.dumps({'frame':perf['frameInterval'],'draw':perf['draw'],'submit':perf['previewStages']['submit'],'surfaces':perf['surfaces'],'release':[r['record']['release'] for r in rows]}),flush=True);assert not err,err;c.close();return {'rows':rows,'perf':perf}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
 for w,three in [(320,False),(390,True)]:
  if os.environ.get('WIDTH') and str(w)!=os.environ['WIDTH']:continue
  result={}
  for label in (['candidate','base'] if os.environ.get('REVERSE320')=='1' else ['base','candidate'] if w==320 else ['candidate','base']):
   result[label]=run(b,BASE if label=='base' else CAND,w,three,label)
   (OUT/f'nohold-{w}-{label}.json').write_text(json.dumps(result[label],indent=2))
  (OUT/f'nohold-{w}.json').write_text(json.dumps(result,indent=2));print('MATCHED scenario/target/style pacing comparison',w,flush=True)
 b.close()
