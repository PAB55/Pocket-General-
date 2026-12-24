"""Actual stock settings link now opens weighted team preview, not old packed art."""
import os,json
from pathlib import Path
from urllib.parse import urlsplit,parse_qs
from playwright.sync_api import sync_playwright
import engine2_full_game_freeze_touch_audit as shared
ROOT=Path(__file__).resolve().parents[1]
shared.HOOK+="\nwindow.residentStats=()=>({team:engine2PreviewGPU?.batch?.skinnedTeam===true,stats:engine2PreviewGPU?.batch?.stats});\n"
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 for w in [320,390]:
  c,page,errors=shared.create(b,w,'',ROOT)
  old=page.evaluate('freezeTest()')
  assert old['backend']=='gpu-field' and old['phase']=='pre',old
  page.locator('#vgamesettings > summary').tap()
  link=page.locator('#v3dgame');assert link.is_visible()
  q=parse_qs(urlsplit(link.get_attribute('href')).query);assert q=={'engine2':['1'],'engine2surface':['shared'],'engine2mesh':['resident'],'engine2asset':['skinnedteam']},q
  link.tap();page.wait_for_url('**engine2asset=skinnedteam',wait_until='domcontentloaded',timeout=25000);page.wait_for_function("typeof freezeTest==='function'&&freezeTest().backend==='gpu-engine2-preview'",timeout=25000)
  new=page.evaluate('freezeTest()');r=page.evaluate('residentStats()');assert r['team'] and r['stats']['skinActors']==22,r
  assert new['mode']==old['mode'] and new['timing']==old['timing']=='freeze' and new['scenario']==old['scenario'] and new['seed']==old['seed'],(old,new)
  assert not errors,errors
  print(json.dumps({'width':w,'teamActors':r['stats']['skinActors'],'mode':new['mode'],'timing':new['timing'],'scenario':new['scenario'],'query':q}),flush=True);c.close()
 b.close()
