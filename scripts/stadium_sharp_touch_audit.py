"""Original/sharp home wordmark, real mobile gameplay, and atlas rotation stress."""
import os,json
from pathlib import Path
from playwright.sync_api import sync_playwright
import engine2_full_game_freeze_touch_audit as shared
ROOT=Path(__file__).resolve().parents[1];BASE=Path(os.environ['BASELINE_ROOT']);OUT=Path(os.environ['AUDIT_DIR'])
shared.HOOK=shared.HOOK.replace('playbackStamp=performance.now()+10000;drawOriginal();','playbackStamp=performance.now()+120000;drawOriginal();queueMicrotask(()=>cancelAnimationFrame(raf));')
shared.HOOK+="""
window.fieldAtlas=()=>({theme:activeStadiumTheme?.key,backend:performanceBackend(),stats:gpuLayers?.batch?.stats});
window.stadiumAtlasStress=()=>{
 const prior=activeStadiumTheme,results=[];
 for(const key of Object.keys(STADIUM_NAMES)){
  activeStadiumTheme=stadiumPaint(key);
  let last=null;
  for(let j=0;j<4;j++){const a=performance.now();draw();const b=performance.now(),stats=gpuLayers?.batch?.stats;results.push({key,j,ms:b-a,backend:performanceBackend(),stats,visible:endZonePaintLayout(s[3],viewBottom(),viewTop(),activeStadiumTheme).length});}
 }
 activeStadiumTheme=prior;draw();return results;
};
"""
def arm(b,w,on):
 c,p,errors=shared.create(b,w,'',ROOT if on else BASE)
 btn=lambda name:p.get_by_role('button',name=name,exact=True)
 p.wait_for_function("freezeTest().phase==='pre'&&freezeTest().settled")
 p.locator('.broadcast').screenshot(path=str(OUT/f'{w}-{on}-pre.png'))
 first=p.evaluate('fieldAtlas()');assert first['backend']=='gpu-field' and first['theme'],first
 rows=p.evaluate('stadiumAtlasStress()');assert len(rows)==128 and all(x['backend']=='gpu-field' and x['stats']['atlasEntries']<=64 and x['visible']>0 for x in rows),rows
 p.evaluate('PGPerf.reset()');p.evaluate('armFreezeTest',1.05);btn('SNAP BALL').tap()
 p.wait_for_function("freezeTest().ready&&freezeTest().phase==='live'",timeout=25000)
 p.locator('#vfield').scroll_into_view_if_needed();p.locator('.broadcast').screenshot(path=str(OUT/f'{w}-{on}-live.png'))
 state=p.evaluate('freezeTest()');target=next(x for x in state['targets'] if 0<x['y']<state['screen']['h'])
 p.touchscreen.tap(target['x'],target['y']);p.wait_for_function("freezeTest().phase==='choose'")
 p.wait_for_timeout(1100);assert p.evaluate('freezeTest()')['t']==1.05
 p.locator('#vactions [data-pass-style=lob]').tap();p.evaluate('releaseHeldClock()');p.wait_for_function("freezeTest().phase==='post'",timeout=45000)
 v=p.evaluate('freezeTest()');assert v['active']==['gpu-field'];btn('Compare every throw').tap();assert p.get_by_role('region',name='Every throw at your release').locator('button[data-pass-type]').count()==15
 perf=p.evaluate('PGPerf.snapshot()');assert not errors,errors
 btn('BACK TO GRADE').tap();btn('NEXT SNAP').scroll_into_view_if_needed();btn('NEXT SNAP').tap();p.wait_for_function("freezeTest().phase==='pre'")
 resets=sum(rows[i]['stats']['atlasEntries']<rows[i-1]['stats']['atlasEntries'] for i in range(1,len(rows)))
 steady=[x for x in rows if x['j']>0];steadyResets=sum(rows[i]['j']>1 and rows[i]['stats']['atlasEntries']<rows[i-1]['stats']['atlasEntries'] for i in range(1,len(rows)))
 d={'width':w,'on':on,'theme':first['theme'],'first':first['stats'],'perf':perf,'maxAtlas':max(x['stats']['atlasEntries'] for x in rows),'atlasResets':resets,'steadyResets':steadyResets,'drawCalls':sorted(set(x['stats']['drawCalls'] for x in rows)),'stress':rows,'record':v['record'],'stats':v['stats'],'rating':v['rating']}
 (OUT/f'{w}-{on}.json').write_text(json.dumps(d,indent=2));print(json.dumps({k:v for k,v in d.items() if k not in ['perf','stress','stats']}),flush=True)
 c.close();return d
if __name__=='__main__':
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  for w in [320,390]:
   if w==320:a=arm(b,w,False);z=arm(b,w,True)
   else:z=arm(b,w,True);a=arm(b,w,False)
   assert a['theme']==z['theme'] and (a['record'],a['stats'],a['rating'])==(z['record'],z['stats'],z['rating'])
   assert z['steadyResets']==0,z['steadyResets']
   print('MATCHED',w,'same actual play, 32-team visual stress, no persistent atlas churn',flush=True)
  b.close()
