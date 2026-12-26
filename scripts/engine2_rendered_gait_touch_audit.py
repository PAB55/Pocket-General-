"""Mobile-sized browser: full game 3D must not change play mechanics.

The clock is held at a reproducible release frame solely during the touchscreen
input test. Actual receiver/trajectory controls, recorded events and Film Room
are used; the same test runs the standard and shared packed renderer.
"""
import json, mimetypes, os
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[1]
BASE='https://pab55.github.io/Pocket-General-/'
HOOK="""
// Use the same deterministic reference fallback in each render arm.
startReferenceRequest=()=>{cancelReferenceRequest();};
let auditArm=null,auditReady=false,auditActive=new Set();
const drawOriginal=draw;
draw=function(){
 const out=drawOriginal();
 if(['live','flight','yac','scramble'].includes(phase))auditActive.add(performanceBackend());
 if(auditArm!==null&&!auditReady&&phase==='live'&&!physicsPending&&t>=auditArm){
  auditReady=true;t=auditArm;playbackStamp=performance.now()+120000;drawOriginal();queueMicrotask(()=>cancelAnimationFrame(raf));
 }
 return out;
};
window.armFreezeTest=at=>{auditArm=at;auditReady=false;auditActive.clear();};
window.freezeTest=()=>{
 const e=record,box=cv.getBoundingClientRect();
 const available=hits.filter(h=>h.x>=10&&h.x<W-10&&h.y>=10&&h.y<H-10&&availableReceiver(h.i,t));
 return {mode,phase,t,release,pick,settled:!preShift,ready:auditReady,continuous:continuousQBMode(),timing:$('vthrowtiming').value,
    scenario:scenarioInfo.id,seed:seedPlay,backend:performanceBackend(),preview:engine2PreviewRequested,active:[...auditActive],
    field:{x:box.x,y:box.y,w:box.width,h:box.height},screen:{w:innerWidth,h:innerHeight},
    targets:available.map(h=>({i:h.i,x:box.x+h.x*box.width/W,y:box.y+h.y*box.height/H})),
    options:Array.from($('vactions').querySelectorAll('[data-pass-style]')).map(b=>b.dataset.passStyle),
    record:e?{end:e.end,result:e.result,reason:e.deadReason,gain:e.gain,release:e.release,i:e.i,type:e.type,score:e.score,
       epa:e.epa?.value,at:e.catchAt,roll:e.rollVisual??null,contact:e.passContact??null}:null,
    stats:structuredClone(sessionStats),rating:gameRating(sessionStats)};
};
window.releaseHeldClock=()=>{playbackStamp=performance.now();};
window.gaitClock=()=>({phase,t});
window.residentStats=()=>({resident:engine2PreviewGPU?.batch?.resident===true,skinned:engine2PreviewGPU?.batch?.skinnedQB===true,team:engine2PreviewGPU?.batch?.skinnedTeam===true,stats:engine2PreviewGPU?.batch?.stats,perf:window.PGPerf?.snapshot()});
"""
def create(b,w,query,root=ROOT,timing=None,noinstancing=False,lowuniform=False,missingasset=False,novtf=False):
 raw=(root/'index.html').read_text()
 idx=raw.rindex('})();')
 html=raw[:idx]+HOOK+raw[idx:]
 ctx=b.new_context(viewport={'width':w,'height':844 if w==390 else 658},is_mobile=True,has_touch=True,device_scale_factor=2,service_workers='block')
 if noinstancing:ctx.add_init_script("""{const old=WebGLRenderingContext.prototype.getExtension;WebGLRenderingContext.prototype.getExtension=function(n){return n==='ANGLE_instanced_arrays'?null:old.call(this,n)}}""")
 if novtf:ctx.add_init_script("""{const old=WebGLRenderingContext.prototype.getParameter;WebGLRenderingContext.prototype.getParameter=function(n){return n===this.MAX_VERTEX_TEXTURE_IMAGE_UNITS?0:old.call(this,n)}}""")
 if lowuniform:ctx.add_init_script("""{const old=WebGLRenderingContext.prototype.getParameter;WebGLRenderingContext.prototype.getParameter=function(n){return n===this.MAX_VERTEX_UNIFORM_VECTORS?64:old.call(this,n)}}""")
 if timing:ctx.add_init_script("localStorage.setItem('pg-throw-timing-v1',"+json.dumps(json.dumps({'mode':timing}))+")")
 def route(q):
  if not q.request.url.startswith(BASE):return q.abort()
  name=urlsplit(q.request.url[len(BASE):]).path or 'index.html'
  if name.startswith('data/scenarios/') or missingasset and name=='engine/engine2-skinned-team.js':return q.abort()
  try:q.fulfill(status=200,body=html if name=='index.html' else (root/name).read_bytes(),content_type=mimetypes.guess_type(name)[0] or 'application/octet-stream')
  except OSError:q.abort()
 ctx.route('**/*',route)
 p=ctx.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
 p.clock.set_fixed_time(datetime(2026,12,22,20,tzinfo=timezone.utc))
 p.goto(BASE+query,wait_until='domcontentloaded')
 p.wait_for_function("freezeTest().phase==='pre'&&freezeTest().settled")
 if ('engine2=1' in query or 'engine2mesh=packed' in query) and 'engine2surface=regular' not in query:
  p.wait_for_function("freezeTest().backend==='gpu-engine2-preview'",timeout=20000)
 return ctx,p,errors

def play(b,w,mode,root=ROOT,diagnostic=False,noinstancing=False,lowuniform=False,missingasset=False,novtf=False):
 three=True
 q=('?drive3d=1&drivepacing=fixed&'+('engine2mesh=packed' if three else 'engine2surface=regular')) if diagnostic else ('?engine2=1&engine2surface=shared&engine2mesh=packed' if three else '')
 q=q.replace('engine2mesh=packed','engine2mesh=resident')
 if mode in ('original','materials','team'):q+='&engine2asset=skinnedteam'
 c,p,errors=create(b,w,q,root=root,noinstancing=noinstancing,lowuniform=lowuniform,missingasset=missingasset,novtf=novtf)
 bootgpu=p.evaluate('residentStats()')
 p.evaluate("""()=>{const old=window.PGEngine2LivePreview.frame;window.gaitSample={ground:0,legacy:0,backpedal:0,arms:0};const skin=window.PGEngine2SkinnedQB;if(skin?.retargetArms){const retarget=skin.retargetArms;skin.retargetArms=function(...args){gaitSample.arms++;return retarget.apply(this,args);};}window.PGEngine2LivePreview.frame=function(...args){const v=old.apply(this,args);if(v?.action?.groundGait){gaitSample.ground++;for(let i=0;i<22;i++)if(v.motion[i*8+2]<-1)gaitSample.backpedal++;}else gaitSample.legacy++;return v;};}""")
 p.evaluate("""()=>{const m=window.PGEngine2Players3D,orig=m.rig;window.renderedGait={prior:{},slide:[],footFrames:0,scaleInputs:[]};m.rig=function(e,xy,motion,contact,i,action,equipment,refined,groundScale){const r=orig.apply(this,arguments);const proof=renderedGait,{phase,t}=window.gaitClock(),k=i*8,pace=Math.hypot(motion[k+2],motion[k+3]);if(action?.groundGait&&['live','flight','yac','film'].includes(phase)&&Number.isFinite(t)){proof.footFrames++;proof.scaleInputs.push(groundScale??1);for(let side=0;side<2;side++){const f=r.limbs[side].foot,ph=((motion[k+4]+(side?.5:0))%1+1)%1;const h=1.65*1.42,a=r.angle,x=xy[i*2]+(Math.cos(a)*f[0]+Math.sin(a)*f[2])*h,z=xy[i*2+1]+(-Math.sin(a)*f[0]+Math.cos(a)*f[2])*h,key=i*2+side,old=proof.prior[key],ok=ph>.04&&ph<.46&&pace>2&&r.plant<.15&&Math.abs(motion[k+2])>pace*.94;if(old&&ok&&old.ok&&old.phase===phase&&t-old.t>.008&&t-old.t<.080&&Math.abs(Math.atan2(Math.sin(a-old.a),Math.cos(a-old.a)))<.04)proof.slide.push(Math.hypot(x-old.x,z-old.z)/(t-old.t));proof.prior[key]={x,z,t,a,ok,phase};}}return r;};}""")
 expected_team=mode in ('original','materials','team') and not novtf and not missingasset and not noinstancing
 expected_qb=mode in ('original','materials','team') and not expected_team and not lowuniform and not noinstancing
 assert bootgpu['resident']==(not noinstancing) and bootgpu['team']==expected_team and bootgpu['skinned']==expected_qb,bootgpu
 if expected_team:assert bootgpu['stats']['skinActors']==22 and sum(bootgpu['stats']['skinRoleCounts'])==22,bootgpu
 p.evaluate('PGPerf.reset()')
 out=Path(os.environ.get('AUDIT_DIR','/tmp'))
 if not noinstancing and not lowuniform and not missingasset and not novtf:p.locator('.broadcast').screenshot(path=str(out/f'{mode}-{w}-pre-exact.png'))
 button=lambda name:p.get_by_role('button',name=name,exact=True)
 boot=p.evaluate('freezeTest()')
 assert boot['mode']==('coach' if diagnostic else 'daily') and boot['timing']=='freeze' and not boot['continuous'],boot
 assert boot['field']['w']>=w*.94,boot
 if three and not diagnostic:assert p.locator('#v3dgame').text_content()=='Return to standard player graphics',p.locator('#v3dgame').text_content()
 rows=[]
 kinds=(('lob',)[:int(os.environ.get('SNAPS','1'))] if not diagnostic and not noinstancing and not lowuniform and not missingasset and not novtf else ('touch',))
 for step,kind in enumerate(kinds):
  if diagnostic:
   button('CALL PASS').tap();button('STICK').tap();button('SNAP BALL').wait_for()
  p.wait_for_function("freezeTest().phase==='pre'&&freezeTest().settled",timeout=30000)
  p.evaluate('armFreezeTest',1.05)
  button('SNAP BALL').tap()
  p.wait_for_function("freezeTest().ready&&freezeTest().phase==='live'",timeout=25000)
  # Bring the real field into the viewport without altering the timeline.
  p.locator('#vfield').scroll_into_view_if_needed()
  state=p.evaluate('freezeTest()')
  if step==0 and not noinstancing and not lowuniform and not missingasset and not novtf:p.locator('.broadcast').screenshot(path=str(out/f'{mode}-{w}-live-exact.png'))
  valid=[t for t in state['targets'] if 0<t['y']<state['screen']['h']]
  assert valid,state
  # Tap an actual receiver hit anchor on the canvas, not a simulated throw.
  target=valid[0]
  p.touchscreen.tap(target['x'],target['y'])
  p.wait_for_function("freezeTest().phase==='choose'",timeout=15000)
  frozen=p.evaluate('freezeTest()')
  assert frozen['pick']==target['i'] and frozen['options']==['bullet','touch','lob'],(frozen,target)
  p.wait_for_timeout(1100)
  after=p.evaluate('freezeTest()')
  assert after['phase']=='choose' and after['t']==frozen['t']==frozen['release']==1.05 and after['pick']==frozen['pick'],(after,frozen)
  p.locator('#vactions [data-pass-style='+kind+']').tap()
  p.evaluate('releaseHeldClock()')
  p.wait_for_function("freezeTest().phase==='post'",timeout=40000)
  result=p.evaluate('freezeTest()')
  assert result['record']['release']==1.05 and result['record']['type']==kind and result['record']['i']==target['i']
  assert result['active']==['gpu-engine2-preview' if three else 'gpu-field'],result
  button('Compare every throw').tap()
  assert p.get_by_role('region',name='Every throw at your release').locator('button[data-pass-type]').count()==15
  assert p.evaluate('freezeTest()')['record']==result['record']
  if step==0:
   replay=p.locator('#vplay')
   replay.tap()
   p.wait_for_function("freezeTest().phase==='film'&&freezeTest().t>=.1",timeout=20000)
   assert p.evaluate('residentStats().resident')==(not noinstancing) and p.evaluate('residentStats().team')==expected_team and p.evaluate('residentStats().skinned')==expected_qb
   p.wait_for_function("document.getElementById('vplay').textContent==='PLAY REPLAY'",timeout=40000)
   assert p.evaluate('freezeTest().record')==result['record']
   if not noinstancing and not lowuniform and not missingasset and not novtf:
    event=result['record'];seek=round(min(event['end'],event['at']+.1 if event['at'] is not None else event['release']+.12)/event['end']*1000)
    p.locator('#vscrub').evaluate("(el,v)=>{el.value=String(v);el.dispatchEvent(new Event('input'))}",seek)
    p.locator('.broadcast').screenshot(path=str(out/f'{mode}-{w}-release-film.png'))
    assert p.evaluate('freezeTest().record')==event
  button('BACK TO GRADE').tap()
  rows.append({k:result[k] for k in ('scenario','seed','record','stats','rating')})
  print(json.dumps({'width':w,'3d':three,'diagnostic':diagnostic,'step':step,'field':boot['field'],'frozen':after['release'],'result':result['record'],'active':result['active']}),flush=True)
  if step+1<len(kinds):button('NEXT SNAP').tap()
 assert not errors,errors
 gait=p.evaluate('gaitSample');assert gait['ground']>0,gait;assert (gait['arms']>0)==(expected_team or expected_qb),gait;print('GROUND_GAIT',w,mode,gait,flush=True)
 proof=p.evaluate('()=>({samples:renderedGait.slide,footFrames:renderedGait.footFrames,scales:[...new Set(renderedGait.scaleInputs)]})');print('RENDERED_GAIT',w,mode,json.dumps(proof),flush=True);stats=p.evaluate('residentStats()');print('ARM_STATS',w,mode,noinstancing,lowuniform,novtf,json.dumps(stats),flush=True)
 c.close()
 return boot,rows,stats

if __name__=='__main__':
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
  for w in (320,390):
   order=('original','materials') if w==320 else ('materials','original')
   arms={}
   for mode in order:arms[mode]=play(b,w,mode,root=Path(os.environ['BASELINE_ROOT']) if mode=='original' else ROOT)
   a,z=arms['original'],arms['materials']
   out=Path(os.environ.get('AUDIT_DIR','/tmp'))
   (out/f'team-freeze-{w}.json').write_text(json.dumps(arms,indent=2))
   assert a[0]['field']==z[0]['field'] and a[1]==z[1],(a,z)
   print('MATCHED',w,len(a[1]),'freeze, real receiver and trajectory taps, actual Film Room and replay, exact physics/EPA/grade/stats',flush=True)
  for fallback in (() if os.getenv('PAIR_ONLY') else ('novtf','lowuniform','noinstancing')):
   old,rows,stats=play(b,320,'team',novtf=fallback!='noinstancing',lowuniform=fallback=='lowuniform',noinstancing=fallback=='noinstancing')
   assert not stats['team'] and stats['skinned']==(fallback=='novtf') and stats['resident']!=(fallback=='noinstancing')
   print('FALLBACK',fallback,rows[0]['record'],stats['stats'],flush=True)
  b.close()
