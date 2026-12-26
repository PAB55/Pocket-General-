'use strict';
(function(scope){
 // Presentation only. Sample authoritative world positions at a fixed rate,
 // independent of display FPS, and retain each player's travel and facing.
 const HZ=30,TAU=2*Math.PI,clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 const angleDiff=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
 function createTrack(roles,read,contactRead=null,withGait=false,prefix=null,readyFacing=null){
  // Prefix rows are immutable completed fixed-step poses; only the caller
  // that verified identical world/contact inputs may supply them.
  const frames=prefix?prefix.slice():[];
  function extend(k){
   while(frames.length<=k){
    const i=frames.length,time=i/HZ,points=read(time),prior=frames.at(-1);
    const contacts=contactRead?contactRead(time,points):null;
    frames.push(points.map((p,j)=>{
     const role=roles[j],home=role==='cv'||role==='ru'?Math.PI:0;
     if(!prior){const initial={x:p.x,z:p.z,yaw:home,travel:0,plant:0,pace:0,vx:0,vz:0,brace:0,contactYaw:home,contactIndex:null};if(withGait)initial.gait=0;return initial;}
     const old=prior[j],dx=p.x-old.x,dz=p.z-old.z,d=Math.hypot(dx,dz),pace=d*HZ;
     let yaw=old.yaw,delta=0,brace=old.brace,contactYaw=old.contactYaw,contactIndex=null;
     // Only actual nearby opponents can initiate this visual bracing envelope.
     // If two are nearly equally close, retain the previous contact while it is in range.
     let closest=-1,closestGap=1.95,heldGap=Infinity;
     const list=contacts?.[j];
     if(list)for(const k of list){
      if(!Number.isInteger(k)||!points[k]||k===j)continue;
      const d=Math.hypot(points[k].x-p.x,points[k].z-p.z);
      if(d<=.05||d>=1.95)continue;
      if(d<closestGap||(d===closestGap&&k<closest)){closest=k;closestGap=d;}
      if(k===old.contactIndex)heldGap=d;
     }
     contactIndex=heldGap<=closestGap+.24?old.contactIndex:closest>=0?closest:null;
     if(contactIndex!==null){const q=points[contactIndex];contactYaw=Math.atan2(q.x-p.x,q.z-p.z);}
     const goalBrace=contactIndex===null?0:1;
     brace+=clamp(goalBrace-brace,-1/(HZ*.16),1/(HZ*.12));
     // An automatic pre-snap shift ends in a ready stance facing the offense.
     // Use the same bounded turn only after observed movement has stopped.
     const ready=readyFacing&&readyFacing(time,role)&&pace<=.20;
     if(pace>.20||brace>0||ready){
      let target=Math.atan2(dx,dz);
      // A QB retreating inside the pocket and pass protectors moving backward
      // keep their shoulders downfield; a lateral rollout turns the hips.
      const retreat=(role==='qb'||role==='ol')&&dz<0&&Math.abs(dx)<Math.abs(dz)*.65;
      // Slow coverage drops use a backpedal before opening the hips.
      const backpedal=role==='cv'&&dz>0&&pace<4.0&&Math.abs(dx)<dz*.75&&Math.abs(angleDiff(old.yaw,home))<1;
      if(retreat||backpedal)target=home;
      if(pace<=.20)target=ready?home:yaw;
      if(brace>0)target+=angleDiff(contactYaw,target)*brace;
      delta=angleDiff(target,yaw);
      if(Math.abs(Math.abs(delta)-Math.PI)<.001)delta=Math.PI;
      yaw+=clamp(delta,-11/HZ,11/HZ);
     }
     const plant=clamp(Math.max((old.pace-pace)*HZ/18,Math.abs(delta)*.55)*clamp(Math.max(old.pace,pace)/2.5,0,1),0,1);
     const frame={x:p.x,z:p.z,yaw,travel:old.travel+d,plant,pace,vx:dx*HZ,vz:dz*HZ,brace,contactYaw,contactIndex};if(withGait)frame.gait=old.gait+d/(1.20+Math.min(pace,10)*.115);return frame;
    }));
   }
  }
  function sample(time){
   const tick=Math.max(0,time)*HZ,k=Math.floor(tick),u=tick-k;
   // Never look beyond the exact requested sample for heading; interpolate
   // between already captured causal poses instead of anticipating a cut.
   extend(k);
   const a=frames[k],b=frames[Math.max(0,k-1)];
   return a.map((p,j)=>{
    const q=b[j],yaw=q.yaw+angleDiff(p.yaw,q.yaw)*u;
    const sample={yaw,x:Math.sin(yaw),z:Math.cos(yaw),travel:q.travel+(p.travel-q.travel)*u,plant:q.plant+(p.plant-q.plant)*u,pace:p.pace,brace:q.brace+(p.brace-q.brace)*u};if(withGait){sample.gait=q.gait+(p.gait-q.gait)*u;sample.vx=p.vx;sample.vz=p.vz;}return sample;
   });
  }
  sample.frameCount=()=>frames.length;sample.copyPrefix=count=>frames.slice(0,count);return sample;
 }
 // The caller captures old input at the exact sampled time; never call an
 // old event accessor after arrival mutates that event. Verify only through
 // the current requested tick, not later replay footage. Stop at first
 // difference: no approximate equality or future contact evidence.
 function verifiedPrefix(oldPoints,oldContacts,read,contacts,limit,initial=null){
  // The caller may supply an already verified immutable input prefix.
  const points=initial?.points||new Map(),contactRows=initial?.contactRows||new Map();let count=initial?.count||0;
  const sameContacts=(a,b)=>{if(a===b)return true;if(!a||!b||a.length!==b.length)return false;for(let j=0;j<a.length;j++){const x=a[j],y=b[j];if(x===y)continue;if(!x||!y||x.length!==y.length||x.some((v,k)=>v!==y[k]))return false;}return true;};
  for(let k=count;k<limit;k++){const old=oldPoints.get(k),prior=oldContacts.get(k);if(!old||!oldContacts.has(k))break;const now=read(k/HZ),row=contacts(k/HZ);if(now.length!==old.length||now.some((p,j)=>p.x!==old[j].x||p.z!==old[j].z)||!sameContacts(prior,row))break;points.set(k,old);contactRows.set(k,prior);count++;}
  return {count,points,contactRows};
 }
 function bodyAxes(yaw){
  return {fx:Math.sin(yaw),fy:-Math.cos(yaw)*.55,rx:Math.cos(yaw),ry:Math.sin(yaw)*.55,
   // Eight cached torso views; continuous hip width/limb direction.
   view:((Math.round(yaw/TAU*8)%8)+8)%8,width:.57+.43*Math.abs(Math.cos(yaw))};
 }
 // Distance-phase ground contact for the standard field player sprites.
 function spriteGroundStep(m,side,plant,brace,line){
  if(!m||![m.gait,m.vx,m.vz,m.yaw].every(Number.isFinite))return null;
  const pace=Math.hypot(m.vx,m.vz),phase=((m.gait+(side>0?.5:0))%1+1)%1,u=phase<.5?phase*2:(phase-.5)*2;
  const smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x);};
  const weight=1-.88*clamp(brace,0,1),amp=(1.20+Math.min(pace,10)*.115)*.25*smooth(pace/.95)*(1-.70*plant)*weight;
  const z=phase<.5?amp*(1-2*u):amp*(-1-2*u+12*u*u-8*u*u*u);
  const lift=phase<.5?0:Math.sin(Math.PI*u)**2*(line?.11:.19)*smooth(pace/2)*weight*(1-.62*plant);
  const hx=Math.sin(m.yaw),hz=Math.cos(m.yaw),long=m.vx*hx+m.vz*hz,lateral=m.vx*hz-m.vz*hx;
  const forward=pace>.01?long/pace:1,sideways=pace>.01?lateral/pace:0,range=.085*(line?1.28:1),offset=range*Math.tanh(z*sideways/range);
  return {x:hx*z*forward+hz*offset,z:hz*z*forward-hx*offset,lift,phase};
 }
 const api={createTrack,verifiedPrefix,bodyAxes,spriteGroundStep};if(typeof module!=='undefined')module.exports=api;else scope.PGTacticalLocomotion=api;
})(typeof window!=='undefined'?window:globalThis);
