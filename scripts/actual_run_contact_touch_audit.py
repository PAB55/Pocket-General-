"""Production entry: actual Coach touches, exact worker/fallback contact receipts, Film scrubbing.
Software Chromium mobile viewports, no native timing claims."""
import os,json,sys
from pathlib import Path
from playwright.sync_api import sync_playwright
import engine2_modern_art_touch_audit as s
ROOT=Path(__file__).resolve().parents[1];BASE=Path(sys.argv[1]);OUT=Path(os.environ['AUDIT_DIR']);OUT.mkdir(parents=True,exist_ok=True)
s.HOOK+='''
let blockRows=[],spriteBrace=[],meshKind=[];const originalDraw=drawFrame;drawFrame=function(...a){blockRows=[];spriteBrace=[];meshKind=[];return originalDraw(...a)};
const paintOriginal=paintEngine2Preview;paintEngine2Preview=function(q,qp,players,e){const records=[{p:q,pose:qp},...players];blockRows=records.map((a,i)=>({i,partner:a.pose?.contact?records.findIndex(b=>b.p===a.pose.contact):-1,evidence:a.pose?.runContactTrace===true,tackle:a.pose?.tackleActor||0}));return paintOriginal(q,qp,players,e);};
const spriteOriginal=tacticalSprite;tacticalSprite=function(...a){let m=a[6];spriteBrace.push({trace:!!m?.runContactTrace,brace:m?.tactical?.brace||0});return spriteOriginal(...a);};
window.installBlockSpy=()=>{const api=window.PGEngine2LivePreview;if(!api||api.spy)return;const orig=api.frame;api.frame=function(...args){const out=orig(...args);if(out)meshKind=Array.from(out.contact.kind);return out;};api.spy=true;};
window.blockAudit=()=>{let e=record,frame=e?visualFrame(t):null;return {phase,t,rows:structuredClone(blockRows),sprite:structuredClone(spriteBrace),kind:meshKind.slice(),record:e&&{result:e.result,gain:e.gain,mesh:e.catchAt,end:e.end,epa:e.epa,reason:e.deadReason,frames:e.runFrames,contact:e.runContactFrames,concept:e.runConcept},lists:frame&&typeof recordedRunContactAt==='function'?recordedRunContactAt(e,t,frame.cv.length,frame.ru.length):null,stats:structuredClone(sessionStats),rating:gameRating(sessionStats),team:engine2PreviewGPU?.batch?.skinnedTeam===true};};
window.forceRunFallback=()=>{const req=requestTrajectory;requestTrajectory=function(input,commit,fail,job){if(job?.kind==='run')return false;return req(input,commit,fail,job);};};
'''
def run(b,root,w,three,label,force=False):
 query='?drive3d=1&drivepacing=fixed&engine2camera=classic&'+('engine2surface=shared&engine2mesh=resident&engine2asset=skinnedteam' if three else 'engine2surface=regular')
 c,p,err=s.create(b,w,query,root);btn=lambda n:p.get_by_role('button',name=n,exact=True)
 if three:p.wait_for_function("residentStats().team&&residentStats().stats.skinActors===22");p.evaluate('installBlockSpy()')
 if force:p.evaluate('forceRunFallback()')
 out=[]
 for family,call,dir in [('ZONE','INSIDE ZONE','RIGHT'),('GAP','POWER','LEFT')]:
  p.wait_for_function("freezeTest().phase==='pre'&&freezeTest().settled")
  for a in ['RUN BALL',family,call,dir,'SNAP BALL']:btn(a).tap()
  p.wait_for_function("freezeTest().phase==='post'",timeout=45000);post=p.evaluate('blockAudit()');rec=post['record'];assert rec['result']=='HANDOFF'
  if label!='base':assert len(rec['contact'])==len(rec['frames']) and any(rec['contact']),rec
  if three:assert post['team']
  btn('TEACH TAPE').tap();p.wait_for_function("freezeTest().phase==='film'");p.locator('#vtapeadvanced').tap();p.wait_for_function("blockAudit().phase==='film'")
  film={};slider=p.locator('#vscrub');samples=[rec['mesh']+.15,min(rec['end']-.15,rec['mesh']+.40),min(rec['end']-.10,rec['mesh']+.65)]
  for t in [*samples,*reversed(samples)]:
   slider.evaluate('(el,v)=>{el.value=String(v);el.dispatchEvent(new Event("input"))}',1000*t/rec['end']);v=p.evaluate('blockAudit()');assert abs(v['t']-t)<.035
   data={k:v[k] for k in ('t','rows','lists','sprite','kind')}
   if label!='base':
    assert v['lists'] is not None and len(v['lists'])==22
    for row in v['rows']:
     if row['partner']>=0 and row['tackle']==0:assert row['partner'] in (v['lists'][row['i']] or []),(row,v['lists'])
    assert all(row['evidence'] for row in v['rows'][1:])
    if three:assert 1 in v['kind'] or not any(v['lists']),v['kind']
    else:assert any(x['brace']>0 for x in v['sprite']) or not any(v['lists'])
   if t in film:assert film[t]==data,(film[t],data)
   else:film[t]=data
   if call=='POWER' and t==samples[1]:p.locator('.broadcast').screenshot(path=str(OUT/f'{label}-{w}-{three}-{force}-blocks.png'))
  out.append({'record':rec,'stats':post['stats'],'rating':post['rating'],'film':film});print(label,w,three,force,call,rec['gain'],len(rec.get('contact') or []) ,[(t,sum(bool(lst) for lst in (v['lists'] or [])),v['kind'].count(1),sum(x['brace']>0 for x in v['sprite'])) for t,v in film.items()],flush=True)
  btn('BACK TO GRADE').tap()
  if call!='POWER':btn('NEXT SNAP').tap()
 assert not err,err;c.close();return out
if __name__=='__main__':
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
  for w,three in [(320,False),(390,True)]:
   results={}
   for label in ('base','candidate') if w==320 else ('candidate','base'):results[label]=run(b,BASE if label=='base' else ROOT,w,three,label)
   for a,c in zip(results['base'],results['candidate']):
    for k in ('stats','rating'):assert a[k]==c[k],k
    assert {k:v for k,v in a['record'].items() if k!='contact'}=={k:v for k,v in c['record'].items() if k!='contact'}
   if w==320:
    results['fallback']=run(b,ROOT,w,three,'fallback',True)
    assert [v['record'] for v in results['candidate']]==[v['record'] for v in results['fallback']];assert [v['stats'] for v in results['candidate']]==[v['stats'] for v in results['fallback']]
   (OUT/f'contacts-{w}.json').write_text(json.dumps(results,indent=2));print('MATCHED',w,three,'actual contacts, physical world/EPA/stats and deterministic Film',flush=True)
  b.close()
