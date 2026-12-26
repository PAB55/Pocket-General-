"""Actual matched designed runs and Film with a closer causal follow camera."""
import os,json
from pathlib import Path
from playwright.sync_api import sync_playwright
import engine2_modern_art_touch_audit as s
root=Path(__file__).resolve().parents[1];base=Path(os.environ['BASELINE_ROOT']);out=Path(os.environ['AUDIT_DIR']);out.mkdir(parents=True,exist_ok=True)
s.HOOK+='''
window.cameraAudit=()=>{const f=visualFrame(t),q=visualQB(t),actors=[q,...f.rx,...f.ol,...f.cv,...f.ru],a=actors.map(project);return {phase,t,depth:VIEW_YARDS,low:cameraLow,projected:a,visible:a.filter(p=>p.x>=0&&p.x<=W&&p.y>=0&&p.y<=H).length,record:record&&{result:record.result,gain:record.gain,mesh:record.catchAt,end:record.end,epa:record.epa,score:record.score,frames:record.runFrames,blocks:record.runContactFrames},stats:structuredClone(sessionStats),rating:gameRating(sessionStats),perf:PGPerf.snapshot()};};
'''
def runs(b,w,three,repo,label):
 q='?drive3d=1&drivepacing=fixed&engine2camera=classic&'+('engine2surface=shared&engine2mesh=resident&engine2asset=skinnedteam' if three else 'engine2surface=regular')
 c,p,err=s.create(b,w,q,repo);btn=lambda x:p.get_by_role('button',name=x,exact=True)
 if three:p.wait_for_function("residentStats().team&&residentStats().stats.skinActors===22")
 rows=[]
 for i,(family,call,direction) in enumerate([('ZONE','INSIDE ZONE','RIGHT'),('ZONE','OUTSIDE ZONE','LEFT')]):
  p.wait_for_function("freezeTest().phase==='pre'&&freezeTest().settled")
  for key in ['RUN BALL',family,call,direction]:btn(key).tap()
  pre=p.evaluate('cameraAudit()');p.locator('.broadcast').screenshot(path=str(out/f'{label}-{w}-{call.replace(" ","-")}-pre.png'))
  p.evaluate('PGPerf.reset()');btn('SNAP BALL').tap();p.wait_for_function("freezeTest().phase==='post'",timeout=45000);post=p.evaluate('cameraAudit()')
  r=post['record'];assert r['result']=='HANDOFF';assert pre['depth']==post['depth']
  btn('TEACH TAPE').tap();p.wait_for_function("freezeTest().phase==='film'");p.locator('#vtapeadvanced').tap()
  samples={};slider=p.locator('#vscrub')
  for at in [r['mesh'],r['mesh']+(r['end']-r['mesh'])*.5,r['end'],r['mesh']+(r['end']-r['mesh'])*.5,r['mesh']]:
   slider.evaluate('(e,v)=>{e.value=String(v);e.dispatchEvent(new Event("input"))}',1000*at/r['end']);a=p.evaluate('cameraAudit()');key=str(at)
   v={k:a[k] for k in ['t','depth','low','projected','visible']};assert a['record']==r
   if key in samples:assert samples[key]==v
   else:samples[key]=v
   if at==r['end']:p.locator('.broadcast').screenshot(path=str(out/f'{label}-{w}-{call.replace(" ","-")}-end.png'))
  rows.append({'pre':{k:pre[k] for k in ('depth','low','visible')},'post':post,'samples':samples})
  print(json.dumps({'label':label,'width':w,'three':three,'call':call,'gain':r['gain'],'preDepth':pre['depth'],'preVisible':pre['visible'],'postLow':post['low'],'mesh':r['mesh'],'cameraLowSamples':[a['low'] for a in samples.values()],'frame':post['perf'].get('frameInterval')}),flush=True)
  btn('BACK TO GRADE').tap()
  if i==0:btn('NEXT SNAP').tap()
 assert not err,err;c.close();return rows
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
 results={}
 for w,three in [(320,False),(390,True)]:
  old=runs(b,w,three,base,'baseline');new=runs(b,w,three,root,'candidate')
  for a,c in zip(old,new):
   for k in ['record','stats','rating']:assert a['post'][k]==c['post'][k],k
   assert c['pre']['visible']>=a['pre']['visible'] and c['pre']['visible']==22,(w,c['pre'],a['pre'])
   assert c['pre']['depth']<=a['pre']['depth'] and c['post']['low']>=a['post']['low']-1e-6
  results[w]={'baseline':old,'candidate':new}
 (out/'camera.json').write_text(json.dumps(results));print('MATCHED actual camera and gameplay on both views, all 22 visible at snap, deterministic Film',flush=True)
 b.close()
