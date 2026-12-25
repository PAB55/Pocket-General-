"""Real default Daily Five touch controls, both actual standard and skinned full-team renderer."""
import os,json
from playwright.sync_api import sync_playwright
import clear_discard_touch_audit as shared
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
 a=shared.run(b,shared.root,390,False,'clean',-1,True,1798142400000,focus=True,daily=True)
 c=shared.run(b,shared.root,390,True,'clean',-1,True,1798142400000,focus=True,daily=True)
 assert a and c and a==c,(a,c)
 print(json.dumps({'actualDailyTouch':True,'rendererParity':True,'release':a['record']['release'],'end':a['record']['end'],'epa':a['record']['epa']['value']}))
 b.close()
