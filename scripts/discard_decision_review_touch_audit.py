"""Actual Daily/Coach discard decisions; compare old physical receipts and unchanged arcade points, no added score."""
import os,sys,json
from pathlib import Path
from playwright.sync_api import sync_playwright
import clear_discard_touch_audit as shared
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
 old=Path(sys.argv[1]);serial=1798142400000
 for w,kind,dir,daily,half in [(320,'clean',-1,False,False),(390,'clean',1,True,False),(390,'pressure',1,False,False),(390,'clean',1,False,True)]:
  focus=daily or half
  a=shared.run(b,old,w,False,kind,dir,True,serial,half=half,focus=focus,daily=daily)
  c=shared.run(b,shared.root,w,False,kind,dir,True,serial,half=half,focus=focus,daily=daily,expect_decision=True)
  assert a and c and c['record']['decision'] is not None and a['record']['decision'] is None
  d=c['record']['decision'];a['record'].pop('decision');c['record'].pop('decision')
  assert a==c,('physics or scoring changed',w,kind,half)
  if daily:
   team=shared.run(b,shared.root,w,True,kind,dir,True,serial,focus=True,daily=True,expect_decision=True)
   assert team and team['record'].pop('decision')==d and team==c
  print(json.dumps({'width':w,'kind':kind,'daily':daily,'halfClock':half,'unchangedPhysicsScoring':True,'decision':d,'score':c['record']['score'],'epa':c['record']['epa']['value']}),flush=True)
 b.close()
