"""Actual touchscreen early queued Freeze and normal later throw; real center/QB receipt."""
import os,json
from pathlib import Path
from playwright.sync_api import sync_playwright
import engine2_modern_art_touch_audit as s
ROOT=Path(__file__).resolve().parents[1];BASE=Path(os.environ['BASELINE_ROOT']);OUT=Path(os.environ['AUDIT_DIR']);OUT.mkdir(parents=True,exist_ok=True)
s.HOOK+='''
window.snapReceiptAudit=()=>({phase,t,receipt:snapExchange?.at??snapVisualExchange?.at??null,gated:!!snapExchange,queue:pendingSnapAction&&{kind:pendingSnapAction.kind,value:pendingSnapAction.value},release,pick,record:record&&{i:record.i,type:record.type,release:record.release,end:record.end,result:record.result,gain:record.gain,epa:record.epa,score:record.score,snap:record.snapExchange?.at??null},stats:structuredClone(sessionStats),rating:gameRating(sessionStats)});
window.resumeSnapReceiptAudit=()=>{playbackStamp=performance.now();cancelAnimationFrame(raf);raf=requestAnimationFrame(tick);};
'''
def play(b,w,three,repo,new,early):
 q='?drive3d=1&drivepacing=fixed&engine2camera=classic&'+('engine2surface=shared&engine2mesh=resident&engine2asset=skinnedteam' if three else 'engine2surface=regular')
 c,p,err=s.create(b,w,q,repo);btn=lambda name:p.get_by_role('button',name=name,exact=True)
 if three:p.wait_for_function('residentStats().team&&residentStats().stats.skinActors===22')
 btn('CALL PASS').tap();btn('STICK').tap();btn('SNAP BALL').wait_for();p.evaluate('armFreezeTest',early);btn('SNAP BALL').tap();p.wait_for_function("freezeTest().ready&&freezeTest().phase==='live'")
 pre=p.evaluate('snapReceiptAudit()')
 p.locator('#vfield').scroll_into_view_if_needed();state=p.evaluate('freezeTest()');target=next(x for x in state['targets'] if 0<x['y']<state['screen']['h'])
 p.touchscreen.tap(target['x'],target['y']);queued=p.evaluate('snapReceiptAudit()')
 if new and early<pre['receipt']:
  assert queued['phase']=='live' and queued['queue'] and queued['queue']['value']==target['i'],(pre,queued)
  assert p.locator('#vactions [data-pass-style=bullet]').count()==0
  p.evaluate('resumeSnapReceiptAudit()')
 p.wait_for_function("freezeTest().phase==='choose'")
 frozen=p.evaluate('snapReceiptAudit()')
 if new:assert frozen['gated'] and frozen['release']>=frozen['receipt'] and abs(frozen['release']-max(early,frozen['receipt']))<=.075,(pre,frozen)
 else:assert frozen['release']==early and not frozen['gated'],frozen
 assert frozen['pick']==target['i'];p.wait_for_timeout(350);assert p.evaluate('snapReceiptAudit()')['t']==frozen['t']
 p.locator('#vactions [data-pass-style=touch]').tap();p.evaluate('releaseHeldClock()');p.wait_for_function("freezeTest().phase==='post'",timeout=40000)
 after=p.evaluate('snapReceiptAudit()');assert after['record']['i']==target['i'] and after['record']['release']==frozen['release']
 if new:assert after['record']['snap']==pre['receipt']
 btn('Compare every throw').tap();assert p.get_by_role('region',name='Every throw at your release').locator('button[data-pass-type]').count()==15
 assert not err,err;c.close();return {'pre':pre,'queued':queued,'frozen':frozen,'after':after}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
 rows=[]
 for w,three in [(320,False),(390,True)]:
  for early in [.05,1.05]:
   a=play(b,w,three,BASE,False,early);c=play(b,w,three,ROOT,True,early)
   if early==1.05:
    for k in ['record','stats','rating']:
     if k=='record':assert {p:v for p,v in a['after'][k].items() if p!='snap'}=={p:v for p,v in c['after'][k].items() if p!='snap'}
     else:assert a['after'][k]==c['after'][k],k
   else:assert a['frozen']['release']<c['pre']['receipt']<=c['frozen']['release']
   print(json.dumps({'width':w,'weighted3d':three,'input':early,'baselineRelease':a['frozen']['release'],'receipt':c['pre']['receipt'],'candidateRelease':c['frozen']['release'],'baselineResult':a['after']['record']['result'],'candidateResult':c['after']['record']['result'],'normalThrowExact':early==1.05}),flush=True);rows.append({'w':w,'early':early,'before':a,'after':c})
 (OUT/'results.json').write_text(json.dumps(rows));b.close()
