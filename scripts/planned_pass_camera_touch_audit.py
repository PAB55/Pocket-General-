"""Actual matched mobile passer via both renderer surfaces; test hook only sets initial drive spot and holds clock for release comparison."""
import os,json,sys
from pathlib import Path
from playwright.sync_api import sync_playwright
import engine2_modern_art_touch_audit as s
BASE=Path(sys.argv[1]);CAND=Path(__file__).resolve().parents[1];OUT=Path(os.environ['AUDIT_DIR']);OUT.mkdir(parents=True,exist_ok=True)
s.HOOK+='''
window.auditMidfield=()=>{driveSpot=35;prep();};
window.cameraSample=()=>{let f=visualFrame(t),p=[visualQB(t),...f.rx,...f.cv,...f.ru,...f.ol].map(project),receivers=f.rx.map(project);return {phase,t,depth:VIEW_YARDS,low:cameraLow,visible:p.filter(q=>q.x>=0&&q.x<=W&&q.y>=0&&q.y<=H).length,eligible:receivers.flatMap((r,i)=>availableReceiver(i,t)?[{i,x:r.x,y:r.y,visible:r.x>=0&&r.x<=W&&r.y>=10&&r.y<=H-5}]:[]),raw:structuredClone(f),qb:visualQB(t),hit:freezeTest().targets.map(x=>x.i),record:freezeTest().record,stats:freezeTest().stats,rating:freezeTest().rating};};
window.cameraDomains=()=>{let n=0,off=[],all22=0;for(let a=0;a<=Math.min(MAX_LIVE,sim.length*DT-DT,contactTime??MAX_LIVE)+1e-6;a+=.05){const f=frameAt(a),q=qb(a);for(let i=0;i<f.rx.length;i++){if(!availableReceiver(i,a))continue;const p=project(f.rx[i]);n++;if(p.y<10||p.y>H-5||p.x<0||p.x>W)off.push([Math.round(a*1000),i]);}if(a===0){all22=[q,...f.rx,...f.cv,...f.ru,...f.ol].map(project).filter(p=>p.x>=0&&p.x<=W&&p.y>=0&&p.y<=H).length;}}return {n,off,all22};};
'''
def run(b,root,w,three,label):
 q='?drive3d=1&drivepacing=fixed&engine2camera=classic&'+('engine2surface=shared&engine2mesh=resident&engine2asset=skinnedteam' if three else 'engine2surface=regular')
 c,p,err=s.create(b,w,q,root);btn=lambda x:p.get_by_role('button',name=x,exact=True)
 p.evaluate('auditMidfield()');p.wait_for_function("freezeTest().phase==='pre'&&freezeTest().settled")
 if three:p.wait_for_function("residentStats().team&&residentStats().stats.skinActors===22")
 rows=[]
 for kind in os.environ.get('KINDS','normal,roll').split(','):
  for key in ['CALL PASS','SLANTS']:btn(key).tap()
  pre=p.evaluate('cameraSample()');domain=p.evaluate('cameraDomains()');assert pre['visible']==22 and domain['all22']==22
  p.locator('.broadcast').screenshot(path=str(OUT/f'{label}-{w}-{kind}-pre.png'))
  p.evaluate('armFreezeTest',.72 if kind=='roll' else 1.05);btn('SNAP BALL').tap();p.wait_for_function("freezeTest().ready&&freezeTest().phase==='live'",timeout=25000)
  if kind=='roll':
   # Advance real roll action after the first held frame; keep the same actual trajectory.
   print(label,w,'roll action ready',p.locator('#vactions').evaluate('(el)=>[...el.children].map(b=>({text:b.textContent,aria:b.getAttribute("aria-label"),disabled:b.disabled}))'),flush=True);p.evaluate('armFreezeTest',1.35);p.locator('[data-focus-extend]').tap(timeout=5000);p.wait_for_function("freezeTest().ready&&freezeTest().phase==='live'",timeout=25000)
  p.locator('#vfield').scroll_into_view_if_needed();live=p.evaluate('cameraSample()');liveDomain=p.evaluate('cameraDomains()');p.locator('.broadcast').screenshot(path=str(OUT/f'{label}-{w}-{kind}-live.png'))
  assert live['depth']==pre['depth'];state=p.evaluate('freezeTest()');target=next(x for x in state['targets'] if x['i']==1)
  p.touchscreen.tap(target['x'],target['y']);p.wait_for_function("freezeTest().phase==='choose'",timeout=15000);fr=p.evaluate('cameraSample()');p.wait_for_timeout(500);assert p.evaluate('cameraSample()')==fr
  assert fr['depth']==pre['depth'] and fr['low']==live['low'] and fr['t']==live['t'];p.locator('#vactions [data-pass-style=touch]').tap();p.evaluate('releaseHeldClock()');p.wait_for_function("freezeTest().phase==='post'",timeout=40000)
  post=p.evaluate('cameraSample()');assert post['depth']==pre['depth'];btn('Compare every throw').tap();assert p.get_by_role('region',name='Every throw at your release').locator('button[data-pass-type]').count()==15
  p.locator('#vplay').tap();p.wait_for_function("freezeTest().phase==='film'&&freezeTest().t>=.1");p.wait_for_function("document.getElementById('vplay').textContent==='PLAY REPLAY'",timeout=40000)
  samples={}
  for at in [.3,.8,1.05,1.6,.8,.3]:
   p.locator('#vscrub').evaluate("(el,v)=>{el.value=String(v);el.dispatchEvent(new Event('input'))}",round(min(post['record']['end'],at)/post['record']['end']*1000));r=p.evaluate('cameraSample()');assert r['record']==post['record'] and r['depth']==pre['depth'];key=str(at)
   if key in samples:assert r==samples[key]
   else:samples[key]=r
  btn('BACK TO GRADE').tap();rows.append(dict(pre=pre,domain=domain,live=live,liveDomain=liveDomain,freeze=fr,post=post,samples=samples));print(label,w,kind,'depth',pre['depth'],'eligible off',len(domain['off']),len(liveDomain['off']),'result',post['record']['result'],flush=True)
  if kind=='normal' and 'roll' in os.environ.get('KINDS','normal,roll'):btn('NEXT SNAP').tap();p.wait_for_function("freezeTest().phase==='pre'&&freezeTest().settled");p.evaluate('auditMidfield()');p.wait_for_function("freezeTest().phase==='pre'&&freezeTest().settled")
 assert not err,err;c.close();return rows
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
 for w,three in [(320,False),(390,True)]:
  if os.environ.get('WIDTH') and str(w)!=os.environ['WIDTH']:continue
  a=run(b,BASE,w,three,'base');(OUT/f'base-{w}-{os.environ.get("KINDS","normal,roll")}.json').write_text(json.dumps(a,indent=2));z=run(b,CAND,w,three,'candidate');(OUT/f'matched-{w}-{os.environ.get("KINDS","normal,roll")}.json').write_text(json.dumps([a,z],indent=2))
  for x,y in zip(a,z):
   assert x['post']['record']==y['post']['record'] and x['post']['stats']==y['post']['stats'] and x['post']['rating']==y['post']['rating']
   for k in ['domain','liveDomain']:assert set(map(tuple,y[k]['off']))<=set(map(tuple,x[k]['off'])),(k,y[k]['off'][:20],x[k]['off'][:20])
   for k in ['pre','live','freeze','post']:assert x[k]['raw']==y[k]['raw'] and x[k]['qb']==y[k]['qb']
  print('MATCHED',w,'normal/roll, all 22 settled, no extra clipped eligible receiver frame, freeze/Film, exact world and result',flush=True)
 b.close()
