"""Actual touch, recorded tackler evidence, and identical football results."""
import os,json
from pathlib import Path
from playwright.sync_api import sync_playwright
import engine2_full_game_freeze_touch_audit as shared
ROOT=Path(__file__).resolve().parents[1]
BASE=Path(os.environ['BASELINE_ROOT'])
shared.HOOK=shared.HOOK.replace('playbackStamp=performance.now()+10000;drawOriginal();','playbackStamp=performance.now()+120000;drawOriginal();queueMicrotask(()=>cancelAnimationFrame(raf));')
shared.HOOK+="""
window.actorSlot=slot=>{n=slot;prep();};
function actorAudit(o){
 if(o.deadReason!=='TACKLED'||!o.runFrames?.length)return null;
 const ret=o.result==='INTERCEPTION',fs=o.runFrames,final=fs.at(-1),carrier=f=>ret?(o.pickDef<f.cv.length?f.cv[o.pickDef]:f.ru[o.pickDef-f.cv.length]):f.rx[o.i],op=f=>ret?[...f.rx,...f.ol,f.qb]:[...f.cv,...f.ru],nearest=f=>op(f).map((p,i)=>({i,d:dist(p,carrier(f))})).sort((a,b)=>a.d-b.d)[0];
 const ids=ret?[nearest(final).i]:o.tacklers;
 if(!ids?.length)return null;
 let oldWrong=0,shownWrong=0,corrected=0,filtered=0,seek=null;
 for(let k=Math.max(0,fs.length-13);k<fs.length;k++){
  const f=fs[k],at=o.end-(fs.length-1-k)*DT,near=nearest(f),old=near.d<2.25?near.i:null,visual=visualTackleContact(o,at,f,f.qb||qb(at)),shown=visual?(ret?(visual.key==='rx'?visual.i:visual.key==='ol'?5+visual.i:10):(visual.key==='cv'?visual.i:f.cv.length+visual.i)):null;
  if(old!==null&&!ids.includes(old)){oldWrong++;if(seek===null)seek=at;if(shown===null)filtered++;else if(ids.includes(shown))corrected++;}
  if(shown!==null&&!ids.includes(shown))shownWrong++;
 }
 return {ids,returnTackler:o.returnTackler??null,oldWrong,shownWrong,filtered,corrected,seek,result:o.result,reason:o.deadReason,gain:o.gain,returnYards:o.returnYards,end:o.end};
}
window.findActorCase=kind=>{
 for(const at of [.85,1.05,1.45,1.65,2.1])if(at<limit-.1&&pocketSpace(at)>.85)for(let i=0;i<5;i++)if(availableReceiver(i,at))for(const type of ['bullet','touch','lob']){
   const e=resolvePassFlight({...evaluate(i,type,at),captureCatchAttempt:true});
   if(e.result!==kind)continue;
   const o=kind==='COMPLETE'?runAfterCatch({...e}):runInterception({...e}),a=actorAudit(o);
   if(a&&a.oldWrong>0)return {at,i,type,a};
 }
 return null;
};
window.actorReceipt=()=>actorAudit(record);
"""
def arm(b,w,team,root,kind,opt=None):
 q='?engine2=1&engine2surface=shared&engine2mesh=resident&engine2asset=skinnedteam' if team else ''
 c,p,errors=shared.create(b,w,q,root)
 btn=lambda name:p.get_by_role('button',name=name,exact=True)
 if opt is None:
  for slot in range(5):
   if slot:p.evaluate('actorSlot',slot)
   p.wait_for_function("freezeTest().phase==='pre'&&freezeTest().settled")
   opt=p.evaluate('findActorCase',kind)
   if opt:opt['slot']=slot;break
  assert opt,kind
 else:
  if opt['slot']:p.evaluate('actorSlot',opt['slot'])
 p.wait_for_function("freezeTest().phase==='pre'&&freezeTest().settled")
 p.evaluate('armFreezeTest',opt['at']);btn('SNAP BALL').tap()
 p.wait_for_function("freezeTest().ready&&freezeTest().phase==='live'",timeout=25000)
 p.locator('#vtargets button[data-receiver="'+str(opt['i'])+'"]').tap();p.wait_for_function("freezeTest().phase==='choose'")
 p.wait_for_timeout(1100);held=p.evaluate('freezeTest()');assert held['t']==held['release']==opt['at'],held
 p.locator('#vactions [data-pass-style='+opt['type']+']').tap();p.evaluate('releaseHeldClock()')
 p.wait_for_function("freezeTest().phase==='post'",timeout=45000)
 a=p.evaluate('actorReceipt()');v=p.evaluate('freezeTest()');assert a and a['result']==kind and a['oldWrong']>0,a
 assert v['active']==['gpu-engine2-preview' if team else 'gpu-field'],v
 if root==ROOT:assert a['shownWrong']==0,a
 else:assert a['shownWrong']>0,a
 btn('Compare every throw').tap();assert p.get_by_role('region',name='Every throw at your release').locator('button[data-pass-type]').count()==15
 assert p.evaluate('actorReceipt()')==a and not errors,errors
 # Real film playback, seek and verify the recorded event is unchanged.
 p.locator('#vplay').tap();p.wait_for_function("freezeTest().phase==='film'&&freezeTest().t>=.1",timeout=20000)
 p.wait_for_function("document.getElementById('vplay').textContent==='PLAY REPLAY'",timeout=45000)
 seek=round(a['seek']/a['end']*1000)
 p.locator('#vscrub').evaluate("(el,v)=>{el.value=String(v);el.dispatchEvent(new Event('input'))}",seek)
 assert p.evaluate('actorReceipt()')==a and not errors
 print(json.dumps({'width':w,'team':team,'candidate':root==ROOT,'opt':opt,'actor':a,'record':v['record'],'stats':v['stats'],'rating':v['rating']}),flush=True)
 c.close();return opt,a,{k:v[k] for k in ['record','stats','rating','scenario','seed']}
if __name__=='__main__':
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  for w,team,kind in [(320,False,'COMPLETE'),(390,True,'INTERCEPTION')]:
   opt,new,nrec=arm(b,w,team,ROOT,kind);_,old,orec=arm(b,w,team,BASE,kind,opt)
   assert nrec==orec,(nrec,orec)
   assert old['ids']==new['ids'] and old['oldWrong']==new['oldWrong'] and new['shownWrong']==0
   print('MATCHED',w,kind,'causal tackler, real touch, same football and Film',flush=True)
  b.close()
