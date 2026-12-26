"""Actual Coach touch, four run concepts both renderers, Film mesh scrubs.
No clock holds during play. Screenshots/measurements are software browser only."""
import os,json,sys,hashlib
from pathlib import Path
from playwright.sync_api import sync_playwright
import engine2_modern_art_touch_audit as s
ROOT=Path(__file__).resolve().parents[1]; BASE=Path(sys.argv[1]); OUT=Path(os.environ['AUDIT_DIR']);OUT.mkdir(parents=True,exist_ok=True)
s.HOOK+='''
let exchangeRows=[],ballCalls=[];
const handoffDraw=drawFrame;drawFrame=function(...a){exchangeRows=[];ballCalls=[];return handoffDraw(...a)};
const handoffSprite=tacticalSprite;tacticalSprite=function(...a){let m=a[6];if(m?.meshReach)exchangeRows.push({role:a[5],weight:m.meshReach,owns:m.meshOwns});return handoffSprite(...a)};
const oldCircle=circle;circle=function(...a){if(a[3]==='#a96338'&&a[4]==='#ffe5b3')ballCalls.push(['held',a[0],a[1],a[2]]);return oldCircle(...a);};
const oldFootball=drawFootball;drawFootball=function(...a){ballCalls.push(['football',a[0],a[1],a[2]]);return oldFootball(...a);};
window.handoffSpy=()=>{let api=window.PGEngine2LivePreview;if(!api||api.spied)return;const old=api.frame;api.frame=function(...a){const v=old(...a);if(v?.action.exchange){let i=v.action.exchangeWith;exchangeRows=[0,i].map(j=>{let e=v.timeline.entities[j],r=PGEngine2Players3D.rig(e,v.xy,v.motion,v.contact,j,v.action,true,true,2.343);return {index:j,owns:v.action.owner===j,weight:v.action.exchange,hands:r.limbs.map(l=>l.hand),ball:r.ballPoint};});}return v;};api.spied=true;};
window.handoffAudit=()=>({t,phase,record:record&&{result:record.result,gain:record.gain,mesh:record.catchAt,end:record.end,epa:record.epa,reason:record.deadReason,frames:record.runFrames,runConcept:record.runConcept},rows:structuredClone(exchangeRows),ball:structuredClone(ballCalls),stats:structuredClone(sessionStats),rating:gameRating(sessionStats),backend:performanceBackend(),team:engine2PreviewGPU?.batch?.skinnedTeam===true});
'''
def run(b,root,w,three,label):
 query='?drive3d=1&drivepacing=fixed&engine2camera=classic&'+('engine2surface=shared&engine2mesh=resident&engine2asset=skinnedteam' if three else 'engine2surface=regular')
 c,p,errors=s.create(b,w,query,root);button=lambda text:p.get_by_role('button',name=text,exact=True)
 if three:p.wait_for_function("residentStats().team&&residentStats().stats.skinActors===22");p.evaluate('handoffSpy()')
 rows=[]
 for family,call,dir in [('ZONE','INSIDE ZONE','RIGHT'),('ZONE','OUTSIDE ZONE','LEFT'),('GAP','POWER','RIGHT'),('GAP','COUNTER','LEFT')]:
  p.wait_for_function("freezeTest().phase==='pre'&&freezeTest().settled")
  for a in ['RUN BALL',family,call,dir,'SNAP BALL']:button(a).tap()
  p.wait_for_function("freezeTest().phase==='post'",timeout=45000)
  result=p.evaluate('handoffAudit()');r=result['record'];assert r['result']=='HANDOFF',result
  if three:assert result['team']
  button('TEACH TAPE').tap();p.wait_for_function("freezeTest().phase==='film'")
  p.locator('#vtapeadvanced').tap();p.wait_for_function("handoffAudit().phase==='film'")
  film={};slider=p.locator('#vscrub');mx=float(slider.get_attribute('max'))
  for t in [r['mesh']-.10,r['mesh']+.10,r['mesh']+.10,r['mesh']-.10]:
   v=max(0,min(mx,t/r['end']*mx));slider.evaluate('(el,v)=>{el.value=String(v);el.dispatchEvent(new Event("input"))}',v)
   info=p.evaluate('handoffAudit()');assert abs(info['t']-t)<.035,(t,info['t'],mx)
   detail={k:info[k] for k in ('t','rows','ball')}
   if t in film:assert film[t]==detail,(film[t],detail)
   else:film[t]=detail
   if label=='candidate' and not three:assert len(info['rows'])==2,info['rows']
   if three:assert len(info['rows'])==2,info['rows']
   if call=='INSIDE ZONE' and t==r['mesh']+.10 and len(film)==2:
    p.locator('.broadcast').screenshot(path=str(OUT/f'{label}-{w}-{three}-mesh.png'))
  rows.append({'record':r,'stats':result['stats'],'rating':result['rating'],'film':film});print(label,w,three,call,r['gain'],r['epa'],json.dumps(film),flush=True)
  # Advanced Film has a Return-to-result control, then explicit Next Snap.
  button('BACK TO GRADE').tap()
  if call!='COUNTER':button('NEXT SNAP').tap()
 assert not errors,errors;c.close();return rows
if __name__=='__main__':
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
  # One matched actual renderer per width, reverse order; all four concepts.
  for w,three in [(320,False),(390,True)]:
   results={}
   for label in ('base','candidate') if w==320 else ('candidate','base'):results[label]=run(b,BASE if label=='base' else ROOT,w,three,label)
   for a,c in zip(results['base'],results['candidate']):
    for k in ('record','stats','rating'):assert a[k]==c[k],k
    for t,v in a['film'].items():assert v['ball']==c['film'][t]['ball'],(w,t,v['ball'],c['film'][t]['ball'])
   (OUT/f'handoff-{w}.json').write_text(json.dumps(results,indent=2));print('MATCHED',w,three,4,'actual runs, exact physics/EPA/stat/ball anchors, reverse Film scrubs',flush=True)
  b.close()
