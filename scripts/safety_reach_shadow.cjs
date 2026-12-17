'use strict';
// Offline only. Model whether existing deep help can get to an observed
// descending segment, without using the intended target or increasing speed.
const assert=require('node:assert/strict');
function safetyReachPoint(p,releaseSafety,releaseReceiver,speed,elapsed,observe,bounds){
 const lag=.12,span=.09,g=10.72;
 if(elapsed<.36||releaseSafety.z<releaseReceiver.z+.5)return null;
 const a=observe(elapsed-lag),b=observe(elapsed-lag-span);
 if(!a||!b||a.height<2.25)return null;
 const eyeX=a.x-p.x,eyeZ=a.z-p.z,view=Math.hypot(eyeX,eyeZ),pace=Math.hypot(p.vx,p.vz);
 if(view>27)return null;
 const facing=pace<1.8||view<.1?1:(eyeX*p.vx+eyeZ*p.vz)/(view*pace);
 const backpedal=eyeZ<0&&p.vz>=0&&p.vz<4.0&&Math.abs(eyeX)<6;
 if(facing<-.28&&!backpedal)return null;
 const vertical=(a.height-b.height)/span-.5*g*span;
 const vx=(a.x-b.x)/span,vz=(a.z-b.z)/span;
 if(vz<7)return null;
 for(const height of [2.9,2.4,1.9]){
  const disc=vertical*vertical+2*g*(a.height-height);
  if(disc<=0)continue;
  const observedHorizon=(vertical+Math.sqrt(disc))/g,h=observedHorizon-lag;
  if(h<.16||h>1.35)continue;
  const x=a.x+vx*observedHorizon,z=a.z+vz*observedHorizon;
  if(z<25||z>bounds.top||x<bounds.left||x>bounds.right)continue;
  // Keep historical momentum and budget for a plant instead of teleporting across a receiver.
  const dx=x-p.x,dz=z-p.z,range=Math.hypot(dx,dz);
  if(range<.65||dz< -6)continue;
  const along=(p.vx*dx+p.vz*dz)/range,initial=Math.max(0,Math.min(speed,along)),
   plant=Math.min(.22,Math.max(0,-along)*.025),time=Math.max(0,h-.10-plant),accel=14,
   ramp=Math.min(time,(speed-initial)/accel),
   reach=initial*ramp+.5*accel*ramp*ramp+speed*(time-ramp);
  if(range<=reach+.55)return {x,z,seconds:h};
 }
 return null;
}
function patch(source,{allowExisting=false}={}){
 const once=(from,to)=>{assert.equal(source.split(from).length,2,from);source=source.replace(from,to);};
 const first='function resolvePassFlight(e,forecast=false){';
 once(first,safetyReachPoint.toString()+'\n'+first);
 const context=' let cleanWaitUntil=null,routineWaitStart=null;';
 once(context,` const shadowDeep=difficulty>1.05&&!extended&&!scenarioInfo?.tracking&&!calledRun&&passStyle==='standard'&&(e.intendedTarget||e.target).z>=30;
 const shadowRelease=shadowDeep?frameAt(e.release):null,shadowActive=new Set();
 const shadowDeepIds=shadowDeep?shadowRelease.cv.map((_,i)=>i).filter(i=>deepRole(s[5],i,shadowRelease.cv.length)&&!(man()&&i<5)):[];
 const shadowBounds=shadowDeep?shadowRelease.cv.map((d,i)=>{
  const midpoint=j=>(d.x+shadowRelease.cv[j].x)/2;
  const left=shadowDeepIds.filter(j=>j!==i&&shadowRelease.cv[j].x<d.x).sort((a,b)=>shadowRelease.cv[b].x-shadowRelease.cv[a].x)[0];
  const right=shadowDeepIds.filter(j=>j!==i&&shadowRelease.cv[j].x>d.x).sort((a,b)=>shadowRelease.cv[a].x-shadowRelease.cv[b].x)[0];
  return {left:left===undefined?-26.3:midpoint(left)-1.5,right:right===undefined?26.3:midpoint(right)+1.5,top:goal()+8};
 }):[];
 ${context.trimStart()}`);
 const key="   move(p,target,v,acc,through,key==='rx'?26.65:26.4);";
 once(key,`   if(key==='cv'&&shadowDeep&&!blocked&&shadowDeepIds.includes(i)&&${allowExisting?'(!reactionMap.has(i)||elapsed>=reactionMap.get(i).delay)':'!reactionMap.has(i)'}){
    const position=safetyReachPoint(p,shadowRelease.cv[i],shadowRelease.rx[e.i],reactionMap.has(i)?reactionMap.get(i).speed:10.2,elapsed,t=>({...ballAt(e,t),height:e.height(t)}),shadowBounds[i]);
    if(position){target=position;acc=18*defenderTurnFactor(p,target);shadowActive.add(i);}
   }
${key}`);
 once('e.airFrames=frames;e.end=','e.airFrames=frames;e.shadowHelp=shadowActive.size;e.end=');
 once('diagnostics:{pressure,releaseSeparation:','diagnostics:{shadowHelp:actual.shadowHelp,pressure,releaseSeparation:');
 return source;
}
module.exports={safetyReachPoint,patch};
