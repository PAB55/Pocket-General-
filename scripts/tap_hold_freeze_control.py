"""Normal Freeze controls independent of Tap or Hold (real touch)."""
import os,json
from pathlib import Path
from playwright.sync_api import sync_playwright
import engine2_full_game_freeze_touch_audit as shared
ROOT=Path(__file__).resolve().parents[1]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 for w in (320,390):
  c,p,errors=shared.create(b,w,'',ROOT)
  btn=lambda name:p.get_by_role('button',name=name,exact=True)
  assert p.evaluate('freezeTest().timing')=='freeze'
  p.locator('#vquickthrow [data-throw-mode=tap]').tap()
  p.locator('#vquickthrow [data-throw-mode=freeze]').tap()
  p.evaluate('armFreezeTest',1.05);btn('SNAP BALL').tap()
  p.wait_for_function("freezeTest().ready&&freezeTest().phase==='live'")
  p.locator('#vfield').scroll_into_view_if_needed()
  s=p.evaluate('freezeTest()');v=[x for x in s['targets'] if 0<x['y']<s['screen']['h']][0]
  p.touchscreen.tap(v['x'],v['y']);p.wait_for_function("freezeTest().phase==='choose'")
  assert p.evaluate('freezeTest().options')==['bullet','touch','lob']
  p.wait_for_timeout(1100)
  assert p.evaluate('freezeTest().release')==p.evaluate('freezeTest().t')==1.05
  p.locator('#vactions [data-pass-style=touch]').tap();p.evaluate('releaseHeldClock()')
  p.wait_for_function("freezeTest().phase==='post'",timeout=30000)
  r=p.evaluate('freezeTest()');assert r['record']['i']==v['i'] and r['record']['type']=='touch' and r['record']['release']==1.05 and r['stats']['attempts']==1
  btn('Compare every throw').tap();assert p.get_by_role('region',name='Every throw at your release').locator('button[data-pass-type]').count()==15
  assert p.evaluate('freezeTest().record')==r['record'] and not errors
  print(json.dumps({'width':w,'release':r['record']['release'],'record':r['record'],'rating':r['rating'],'film':15}),flush=True)
  c.close()
 b.close()
