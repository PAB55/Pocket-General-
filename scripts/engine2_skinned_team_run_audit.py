"""One actual Coach designed rushing play per renderer, same scenario/seed."""
import json,os
from pathlib import Path
from playwright.sync_api import sync_playwright
import engine2_pacing_touch_audit as shared
shared.HOOK+='\nwindow.teamActive=()=>({team:engine2PreviewGPU?.batch?.skinnedTeam===true,stats:engine2PreviewGPU?.batch?.stats});\n'
ROOT=Path(__file__).resolve().parents[1]
OUT=Path(os.environ.get('AUDIT_DIR','/tmp'))
def run(browser,team):
 q='?drive3d=1&drivepacing=fixed&engine2mesh=resident'+('&engine2asset=skinnedteam' if team else '')
 c,p,errors=shared.create(browser,ROOT,q)
 button=lambda label:p.get_by_role('button',name=label,exact=True)
 p.wait_for_function("pacingAudit().phase==='pre'&&pacingAudit().settled")
 p.wait_for_function("pacingAudit().backend==='gpu-engine2-preview'")
 assert p.evaluate('teamActive().team')==team
 p.evaluate('PGPerf.reset()');p.evaluate('armPacingCase','run')
 for label in ['RUN BALL','ZONE','INSIDE ZONE','RIGHT']:button(label).tap()
 button('SNAP BALL').tap()
 button('TEACH TAPE').wait_for(timeout=40000)
 state=p.evaluate('pacingAudit()');assert state['active']==['gpu-engine2-preview'],state
 assert state['play']['result']=='HANDOFF' and isinstance(state['play']['epa'],(float,int)),state
 assert p.evaluate('teamActive().team')==team
 button('TEACH TAPE').tap();p.wait_for_function("pacingAudit().phase==='film'")
 assert p.evaluate('pacingAudit().play')==state['play']
 p.locator('#vfield').scroll_into_view_if_needed();p.locator('.broadcast').screenshot(path=str(OUT/f'run-{team}-film.png'))
 p.locator('#vtapeskip').tap()
 assert not errors,errors
 c.close();return state['play']
if __name__=='__main__':
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
  a,z=run(b,False),run(b,True)
  assert a==z,(a,z)
  (OUT/'run-matched.json').write_text(json.dumps([a,z],indent=2))
  print('MATCHED designed run, exact actual outcome/EPA/stats/film',json.dumps(z),flush=True)
  b.close()
