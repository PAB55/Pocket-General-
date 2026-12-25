"""Actual default focus/auto-roll expanded release, old/new clock event and real Daily renderer parity."""
import os,sys,json
from pathlib import Path
from playwright.sync_api import sync_playwright
import clear_discard_touch_audit as shared
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
 old=Path(sys.argv[1]);serial=1798142400000
 a=shared.run(b,old,390,False,'expanded',1,True,serial,half=True,focus=True,expected_flight=False,comparison_base=old)
 c=shared.run(b,shared.root,390,False,'expanded',1,True,serial,half=True,focus=True,expected_flight=True,comparison_base=old)
 assert a and c and a['input']==c['input'] and a['record']['comparisonFrame']==c['record']['release']
 assert c['record']['discardEnvelope'] and c['record']['epa']['expired'] and not a['record']['epa']['expired']
 print(json.dumps({'expandedHalfClock':True,'release':c['record']['release'],'oldEPA':a['record']['epa'],'newEPA':c['record']['epa']}),flush=True)
 a=shared.run(b,old,390,False,'expanded',1,True,serial,focus=True,daily=True,expected_flight=False,comparison_base=old)
 c=shared.run(b,shared.root,390,False,'expanded',1,True,serial,focus=True,daily=True,expected_flight=True,comparison_base=old)
 d=shared.run(b,shared.root,390,True,'expanded',1,True,serial,focus=True,daily=True,expected_flight=True,comparison_base=old)
 assert a and c and d and c==d and a['input']==c['input']
 assert c['record']['discardEnvelope'] and a['record']['comparisonFrame']==c['record']['release']
 print(json.dumps({'expandedActualDailyTouch':True,'rendererParity':True,'release':c['record']['release'],'end':c['record']['end'],'epa':c['record']['epa']['value']}),flush=True);b.close()
