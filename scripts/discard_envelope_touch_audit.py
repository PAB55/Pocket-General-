"""Actual roll and discard taps at newly qualified observed geometry, with old/new and actual skinned-renderer parity."""
import os,sys,json
from pathlib import Path
from playwright.sync_api import sync_playwright
import clear_discard_touch_audit as shared
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
 old=Path(sys.argv[1]);serial=1798142400000
 for w,dir in [(320,-1),(390,1)]:
  a=shared.run(b,old,w,False,'expanded',dir,True,serial,expected_flight=False,comparison_base=old)
  c=shared.run(b,shared.root,w,False,'expanded',dir,True,serial,expected_flight=True,comparison_base=old)
  d=shared.run(b,shared.root,w,True,'expanded',dir,True,serial,expected_flight=True,comparison_base=old)
  assert a and c and d and c==d,(w,dir)
  assert a['input']==c['input'] and a['record']['comparisonFrame']==c['record']['release']
  assert a['record']['discardFlight'] is False and c['record']['discardEnvelope'] is True
  for k in ('result','gain','score','groups','roll'):assert a['record'][k]==c['record'][k],(w,k)
  for k in a['stats']:
   if k not in ('epaSum','epaCount','epaEmpirical'):assert a['stats'][k]==c['stats'][k],(w,k)
  print(json.dumps({'width':w,'direction':dir,'expandedActualTouch':True,'oldEnd':a['record']['end'],'newEnd':c['record']['end'],'rendererParity':True,'oldEPA':a['record']['epa']['value'],'newEPA':c['record']['epa']['value']}),flush=True)
 # Established clear flight must be unchanged, even if stronger uncertainty check would be more restrictive.
 a=shared.run(b,old,390,False,'unchanged',1,True,serial,expected_flight=True,comparison_base=old)
 c=shared.run(b,shared.root,390,False,'unchanged',1,True,serial,expected_flight=True,comparison_base=old)
 assert a and c and a==c
 # Contact-heavy cases remain abstract; do not turn a possible contact into an assured loft.
 a=shared.run(b,old,390,False,'pressure',1,True,serial,expected_flight=False,comparison_base=old)
 c=shared.run(b,shared.root,390,False,'pressure',1,True,serial,expected_flight=False,comparison_base=old)
 d=shared.run(b,shared.root,390,True,'pressure',1,True,serial,expected_flight=False,comparison_base=old)
 assert a and c and d and a==c==d
 print(json.dumps({'establishedClearExact':True,'unqualifiedContactExact':True,'noFalseFlight':True}),flush=True)
 b.close()
