"""Read-only observation of live 3D rig yaw and standard directional track.
No physics, animation or rendering output is replaced; saved records preserved."""
import json,os,math
from pathlib import Path
from playwright.sync_api import sync_playwright
import engine2_pacing_touch_audit as shared
root=Path(__file__).resolve().parents[1]
legacy=os.getenv('PG_CAUSAL_BASELINE')=='1'
shared.HOOK += """
let observedPose=[],observePhase='live',poseMode=null;
window.installPoseAudit=()=>{
 const bridge=window.PGEngine2LivePreview,rig=window.PGEngine2Players3D;
 if(!bridge||!rig)return false;
 const source=bridge.frame;
 bridge.frame=function(...args){
  const data=source(...args);
  const isLive=['live','flight','yac','scramble'].includes(phase),isFilm=phase==='film'&&!filmAlt;
  if(data&&(isLive&&observePhase==='live'||isFilm&&observePhase==='film')){
   const event=isFilm?record:flight,track=tacticalTrackAt(t,event);
   if(track) {
    const rows=data.timeline.entities.map((entity,i)=>{
     const a=rig.rig(entity,data.xy,data.motion,data.contact,i,data.action,true,true);
     return {i,role:entity.role,x:data.xy[2*i],z:data.xy[2*i+1],yaw:a.angle,standardYaw:track[i].yaw,plant:a.plant,standardPlant:track[i].plant,pace:track[i].pace,brace:data.contact.weight[i],kind:data.contact.kind[i]};
    });
    observedPose.push({t,phase,rows});
   }
  }
  return data;
 };
 return true;
};
window.clearPoseAudit=()=>{observedPose=[];observePhase='live';};
window.getPoseAudit=()=>observedPose;
window.captureFilmPose=times=>{observePhase='film';observedPose=[];teachPlaying=false;const savedStage=teachStage;teachStage=-1;const prior=t;
 for(const at of times){t=at;draw();}
 t=prior;teachStage=savedStage;observePhase='none';return observedPose;};
"""
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 c,p,errors=shared.create(b,root,'?drive3d=1&drivepacing=fixed&engine2mesh=packed'+('&engine2causal=0' if legacy else ''))
 assert p.evaluate('installPoseAudit()')
 btn=lambda label:p.get_by_role('button',name=label,exact=True)
 rows=[]
 for j,call in enumerate(['run','pocket','rollout']):
  p.wait_for_function("pacingAudit().phase==='pre'&&pacingAudit().settled")
  p.evaluate('clearPoseAudit()');p.evaluate('armPacingCase',call)
  if call=='run':
   for label in ['RUN BALL','ZONE','INSIDE ZONE','RIGHT']:btn(label).tap()
   btn('SNAP BALL').tap()
  else:
   btn('CALL PASS').tap();btn('STICK' if call=='pocket' else 'FLOOD').tap()
   p.wait_for_function("pacingAudit().phase==='pre'&&pacingAudit().settled")
   btn('SNAP BALL').tap()
  btn('TEACH TAPE').wait_for(timeout=45000)
  live=p.evaluate('getPoseAudit()');result=p.evaluate('pacingAudit()')
  assert result['active']==['gpu-engine2-preview'] and not errors,(result,errors)
  btn('TEACH TAPE').tap();p.wait_for_function("pacingAudit().phase==='film'")
  times=sorted(set(round(f['t'],9) for f in live if f['t']>0 and f['t']<result['play']['end']))
  if len(times)>35:times=times[::max(1,len(times)//35)]
  film=p.evaluate('captureFilmPose',times)
  assert p.evaluate('pacingAudit().play')==result['play']
  p.locator('#vtapeskip').tap()
  angle=lambda a,b:abs(math.atan2(math.sin(a-b),math.cos(a-b)))
  velocities=[angle(y['yaw'],x['yaw'])/(b['t']-a['t']) for a,b in zip(live,live[1:])
     if .008<=b['t']-a['t']<=.12 for x,y in zip(a['rows'],b['rows']) if x['kind'] not in (4,6) and y['kind'] not in (4,6)]
  lookup={round(f['t'],8):f for f in film}
  pairs=[(x,y) for a in live if round(a['t'],8) in lookup
     for x,y in zip(a['rows'],lookup[round(a['t'],8)]['rows']) if math.hypot(x['x']-y['x'],x['z']-y['z'])<1e-4]
  assert velocities and len(pairs)>=100,(call,len(velocities),len(pairs))
  peak=max(velocities);yaw_error=max(angle(x['yaw'],y['yaw']) for x,y in pairs)
  if not legacy:
   assert peak<30 and yaw_error<.1,(call,peak,yaw_error)
   assert all(abs(x['plant']-y['plant'])<1e-4 and abs(x['brace']-y['brace'])<1e-4 and x['kind']==y['kind'] for x,y in pairs if x['kind'] not in (4,6) and y['kind'] not in (4,6)),call
  print(json.dumps({'call':call,'intervals':len(velocities),'peak':peak,'filmPairs':len(pairs),'peakReplayYawError':yaw_error}),flush=True)
  rows.append({'call':call,'result':result['play'],'live':live,'film':film})
  (Path(os.environ.get('AUDIT_DIR','/tmp'))/'pose-live-film.json').write_text(json.dumps(rows))
  print(call,result['play']['result'],len(live),len(film),flush=True)
  if j<2:btn('NEXT SNAP').tap()
 (Path(os.environ.get('AUDIT_DIR','/tmp'))/'pose-live-film.json').write_text(json.dumps(rows))
 assert not errors,errors
 c.close();b.close()
