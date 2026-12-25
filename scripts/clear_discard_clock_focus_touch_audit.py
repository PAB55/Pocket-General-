"""Same observed release through actual Freeze/focus controls, timed half-expiry fixture."""
import os,sys,json
from pathlib import Path
from playwright.sync_api import sync_playwright
import clear_discard_touch_audit as shared
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
 base=Path(sys.argv[1]);serial=1798142400000
 a=shared.run(b,base,390,False,'clean',-1,False,serial,half=True,focus=True)
 c=shared.run(b,shared.root,390,False,'clean',-1,True,serial,half=True,focus=True)
 assert a and c and a['input']==c['input'];assert a['record']['comparisonFrame']==c['record']['release'];assert c['record']['epa']['expired'] and not a['record']['epa']['expired']
 assert c['record']['epa']['next'] is None and a['record']['epa']['next'] is not None
 print(json.dumps({'halfClockFixture':True,'actualFocusTap':True,'release':c['record']['release'],'before':a['record']['epa'],'after':c['record']['epa']}),flush=True)
 b.close()
