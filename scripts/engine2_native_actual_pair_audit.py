"""Actual 390px matched repeated Coach snaps; no synthetic timing entries."""
import os,json
from pathlib import Path
from playwright.sync_api import sync_playwright
import engine2_full_game_freeze_touch_audit as shared
ROOT=Path(__file__).resolve().parents[1]
shared.HOOK=shared.HOOK.replace('playbackStamp=performance.now()+10000;drawOriginal();','playbackStamp=performance.now()+120000;drawOriginal();queueMicrotask(()=>cancelAnimationFrame(raf));')
def run(p,team):
 btn=lambda n:p.get_by_role('button',name=n,exact=True)
 expected='gpu-engine2-preview' if team else 'gpu-field'
 p.wait_for_function("typeof freezeTest==='function'&&freezeTest().phase==='pre'&&freezeTest().settled")
 p.wait_for_function('freezeTest().backend==='+json.dumps(expected),timeout=25000)
 p.get_by_text('Drive pacing check',exact=True).tap()
 rows=[]
 for slot,concept in enumerate(['STICK','FLOOD','RUN','STICK','FLOOD','RUN']):
  p.wait_for_function("freezeTest().phase==='pre'&&freezeTest().settled")
  if concept=='RUN':
   for n in ['RUN BALL','ZONE','INSIDE ZONE','RIGHT']:btn(n).tap()
   btn('SNAP BALL').tap()
  else:
   btn('CALL PASS').tap();btn(concept).tap()
   p.evaluate('armFreezeTest',1.05);btn('SNAP BALL').tap()
   p.wait_for_function("freezeTest().ready&&freezeTest().phase==='live'",timeout=35000)
   p.locator('#vtargets button[data-receiver="0"]').tap();p.wait_for_function("freezeTest().phase==='choose'")
   p.locator('#vactions [data-pass-style=lob]').tap();p.evaluate('releaseHeldClock()')
  p.wait_for_function("freezeTest().phase==='post'",timeout=45000)
  r=p.evaluate('freezeTest()');assert r['record'],r
  if concept!='RUN':assert r['record']['release']==1.05
  else:assert r['record']['result']=='HANDOFF'
  rows.append({k:r[k] for k in ['record','stats','scenario','seed','rating']})
  print('SNAP',team,slot,concept,r['record'],flush=True)
  btn('Read drive sample').tap()
  if slot<5:btn('Repeat matched drive').tap()
 rpt=p.locator('#vengine2qualification').inner_text();assert '6 completed same-renderer snaps' in rpt and 'Sample ready to compare' in rpt,rpt
 if team:assert 'actual mesh: skinned team' in rpt,rpt
 btn('Save sample for native comparison').tap();saved=p.locator('#vengine2qualification').inner_text()
 print('ACTUAL REPORT',team,saved,flush=True)
 return rows,saved
if __name__=='__main__':
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  c,p,errors=shared.create(b,390,'?drive3d=1&engine2surface=regular&drivepacing=fixed&engine2camera=classic',ROOT)
  old,report=run(p,False)
  p.get_by_role('link',name='Native comparison · full-team 3D · fixed 1.50×').tap()
  p.wait_for_url('**engine2asset=skinnedteam&drivepacing=fixed&engine2camera=classic',timeout=25000,wait_until='domcontentloaded')
  new,report=run(p,True)
  assert old==new,(old,new)
  assert 'Standard · gpu-field / standard · 6 snaps' in report and 'Full-team 3D · gpu-engine2-preview / skinned team · 6 snaps' in report,report
  assert not errors,errors
  print('MATCHED 12 actual repeated snaps, no synthetic intervals, local paired report saved',flush=True)
  c.close();b.close()
