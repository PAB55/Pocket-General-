"""Matched actual option touches, stable observed read key and real mesh outcome."""
import os,json
from pathlib import Path
from PIL import Image,ImageChops
from playwright.sync_api import sync_playwright
import engine2_modern_art_touch_audit as s
root=Path(__file__).resolve().parents[1];base=Path(os.environ['BASELINE_ROOT']);out=Path(os.environ['AUDIT_DIR']);out.mkdir(parents=True,exist_ok=True)
s.HOOK+='''
window.keySamples=[];window.keyEvents=[];window.keyAudit=()=>({phase,t,record:record&&structuredClone(record),label:cv.getAttribute('aria-label'),edge:calledRun?.readEdge,stats:structuredClone(sessionStats),initial:frameAt(0).ru,current:frameAt(t).ru,team:engine2PreviewGPU?.batch?.skinnedTeam===true});
if(typeof drawRunDecisionKey==='function'){const oldKey=drawRunDecisionKey;drawRunDecisionKey=function(f){if(calledRun?.option&&(['live','choose'].includes(phase))){const k=runDecisionKey(calledRun,phase,pendingRunMesh,frameAt(0),f);if(k)window.keySamples.push({phase,t,edge:k.edge,x:k.actor.x,z:k.actor.z,expectedX:f.ru[k.edge].x,expectedZ:f.ru[k.edge].z});}return oldKey(f);};}
'''
def play(b,w,three,repo,new,concept,direction,choice):
 query='?drive3d=1&drivepacing=fixed&engine2camera=classic&'+('engine2surface=shared&engine2mesh=resident&engine2asset=skinnedteam' if three else 'engine2surface=regular')
 c,p,err=s.create(b,w,query,repo);btn=lambda n:p.get_by_role('button',name=n,exact=True)
 if three:p.wait_for_function("residentStats().team&&residentStats().stats.skinActors===22")
 for x in ['RUN BALL','QUARTERBACK',concept,direction,'SNAP BALL']:btn(x).tap()
 btn(choice).wait_for(timeout=30000);a=p.evaluate('keyAudit()');assert a['phase']=='choose'
 p.locator('.broadcast').screenshot(path=str(out/f'{w}-{concept.replace(" ","-")}-{direction}-{choice[:2]}-{new}.png'))
 p.wait_for_timeout(350);b0=p.evaluate('keyAudit()');assert b0['t']==a['t'] and b0['edge']==a['edge']
 samples=p.evaluate('keySamples')
 if new:
  assert 'highlighted modeled edge' in b0['label'],b0['label']
  assert 'MESH PAUSED' in p.locator('.arena').evaluate("el=>getComputedStyle(el,'::after').content")
  assert len(samples)>0 and any(q['phase']=='choose' for q in samples) and any(q['phase']=='live' for q in samples),samples
  assert all(q['edge']==a['edge'] and q['x']==q['expectedX'] and q['z']==q['expectedZ'] for q in samples),samples
 btn(choice).tap();btn('TEACH TAPE').wait_for(timeout=45000);r=p.evaluate('keyAudit()');assert r['record']['result'] in ['HANDOFF','QB RUN']
 assert r['record']['optionDecision']==('KEEP' if choice=='QB KEEP' else 'GIVE')
 btn('TEACH TAPE').tap();p.wait_for_function("freezeTest().phase==='film'");p.locator('#vtapeadvanced').tap();p.locator('#vscrub').press('End');film=p.evaluate('keyAudit()');assert film['record']['gain']==r['record']['gain']
 assert not err,err;c.close()
 return {'record':r['record'],'stats':r['stats'],'choiceTime':a['t'],'edge':a['edge'],'samples':samples}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
 for w,three,concept,direction,choice in [(320,False,'ZONE READ','RIGHT','GIVE TO RB'),(320,False,'POWER READ','LEFT','QB KEEP'),(390,True,'ZONE READ','LEFT','QB KEEP'),(390,True,'POWER READ','RIGHT','GIVE TO RB')]:
  a=play(b,w,three,base,False,concept,direction,choice);c=play(b,w,three,root,True,concept,direction,choice)
  for k in ('record','stats','choiceTime','edge'):assert a[k]==c[k],(k,w,concept)
  name=f'{w}-{concept.replace(" ","-")}-{direction}-{choice[:2]}'
  img=ImageChops.difference(Image.open(out/(name+'-False.png')).convert('RGB'),Image.open(out/(name+'-True.png')).convert('RGB'));assert img.getbbox(),name
  print(json.dumps({'width':w,'three':three,'concept':concept,'choice':choice,'edge':c['edge'],'mesh':c['choiceTime'],'samples':len(c['samples']),'result':c['record']['result'],'gain':c['record']['gain'],'exact':True,'imageChanged':img.getbbox()}),flush=True)
 b.close()
