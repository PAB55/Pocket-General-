"""Actual worker qualification in the isolated Coach diagnostic, no save or renderer sample touch."""
import os,json
from pathlib import Path
from playwright.sync_api import sync_playwright
import engine2_full_game_freeze_touch_audit as shared
ROOT=Path(__file__).resolve().parents[1]
shared.HOOK+="""
window.nativeCheckState=()=>({phase,mode,seed:seedPlay,stats:structuredClone(sessionStats),saves:Object.fromEntries(Object.keys(localStorage).sort().map(k=>[k,localStorage.getItem(k)])),qualification:engine2Qualification?.readySamples('standard',nativeComparisonConfig())?.length??null});
"""
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--disable-gpu','--no-sandbox'])
 for w in (320,390):
  c,p,errors=shared.create(b,w,'?drive3d=1&engine2surface=regular&drivepacing=fixed&engine2camera=classic',ROOT)
  before=p.evaluate('nativeCheckState()');assert before['mode']=='coach'
  p.get_by_text('Drive pacing check',exact=True).tap()
  out=p.locator('#vopponentqualification')
  p.get_by_role('button',name='Test opponent physics speed (isolated)',exact=True).tap()
  p.wait_for_function("document.getElementById('vopponentqualification').textContent.includes('COMPLETE · 12 accepted')||document.getElementById('vopponentqualification').textContent.includes('INCOMPLETE ·')",timeout=80000)
  result=out.inner_text();assert 'COMPLETE · 12 accepted' in result,result
  assert 'Valid worker receipts 12/12 · repeated same-input exact 6/6 pairs' in result,result
  assert p.evaluate('nativeCheckState()')==before and not errors,errors
  print(json.dumps({'width':w,'noSaveOrSessionChange':True,'report':result}),flush=True)
  if w==390:
   p.evaluate("""()=>{const post=Worker.prototype.postMessage;Worker.prototype.postMessage=function(m,...a){if(m?.job?.kind==='opponent-drive')return;return post.call(this,m,...a)}}""")
   p.get_by_role('button',name='Test opponent physics speed (isolated)',exact=True).tap()
   p.wait_for_function("document.getElementById('vopponentqualification').textContent.includes('INCOMPLETE · 4.5s timeout')",timeout=20000)
   failed=out.inner_text();assert 'Valid worker receipts 0/12' in failed and 'COMPLETE · 12 accepted' not in failed
   assert p.evaluate('nativeCheckState()')==before and not errors
   print(json.dumps({'width':w,'forcedTimeoutStopsWithoutQualification':True,'noSaveOrSessionChange':True,'report':failed}),flush=True)
  c.close()
 b.close()
