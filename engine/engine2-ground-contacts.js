'use strict';
(function(scope){
// Pure presentation-only prototype. Never reads a future world sample.
// Authoritative trajectories and gameplay are inputs, never outputs.
const HZ=30,TAU=2*Math.PI,clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const ease=t=>{const u=clamp(t,0,1);return u*u*(3-2*u);};
const mix=(a,b,u)=>a+(b-a)*u,angleDiff=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
const horizontal=1.65*1.42;
// Modeled cadence shape (not NFL calibrated). Step-frequency anchors from
// prior public locomotion studies; backpedal/lateral steps remain compact.
function stepRate(speed,forward){
 const mps=speed*.9144;
 let hz=mps<=4?1.0+.4*mps:Math.min(4.3,2.6+.30*(mps-4));
 hz*=mix(1.22,1,Math.abs(forward));return clamp(hz,1,4.8);
}
function stanceDuty(speed){return mix(.56,.40,ease((speed-1.5)/5.5));}
// Project into a fixed local reachable envelope (rig units). Every actual
// stance release is tracked; no mixing with legacy gait phases.
function feasible(p,yaw,side,role,f){
 const c=Math.cos(yaw),s=Math.sin(yaw),dx=f.x-p.x,dz=f.z-p.z,w=role==='ol'||role==='ru'?1.28:1;
 const x0=(dx*c-dz*s)/horizontal,z0=(dx*s+dz*c)/horizontal;
 const x=side*clamp(side*x0,.052*w,.28*w),bound=Math.sqrt(Math.max(.005,.44*.44-x*x));
 const z=clamp(z0,-bound,bound),X=p.x+(x*c+z*s)*horizontal,Z=p.z+(-x*s+z*c)*horizontal;
 return {x:X,z:Z,correction:Math.hypot(X-f.x,Z-f.z)};
}
function neutral(p,yaw,side,role){
 const width=role==='ol'||role==='ru'?1.28:1,rx=Math.cos(yaw),rz=-Math.sin(yaw),fx=Math.sin(yaw),fz=Math.cos(yaw);
 return {x:p.x+rx*side*(.107+(width>1?.018:0))*width*horizontal-fx*.04*horizontal,z:p.z+rz*side*(.107+(width>1?.018:0))*width*horizontal-fz*.04*horizontal};
}
function target(p,m,side,role,rate,duty){
 const n=neutral(p,m.yaw,side,role),stanceTime=duty*2/rate;
 const lead=Math.min(.96,m.pace*(stanceTime*.50+.5/HZ));
 const vx=m.pace>.01?m.vx/m.pace:0,vz=m.pace>.01?m.vz/m.pace:0;
 return feasible(p,m.yaw,side,role,{x:n.x+vx*lead,z:n.z+vz*lead});
}
function create(roles,read,motionRead,prefix=null){
 const frames=prefix?prefix.slice():[];
 const make=(p,m,role)=>({phase:0,feet:[-1,1].map(side=>{const n=neutral(p,m.yaw,side,role);return {...n,phase:side===1?.5:0,y:.065,contact:true,from:n,duty:.56,forced:false}}),yaw:m.yaw,pace:m.pace,root:{x:p.x,z:p.z},vx:m.vx,vz:m.vz,accelX:0,accelZ:0,balanceX:0,balanceZ:0});
 function extend(k){
  while(frames.length<=k){
   const t=frames.length/HZ,pts=read(t),motion=motionRead(t),prior=frames.at(-1);
   frames.push(pts.map((p,i)=>{
    const role=roles[i],m=motion[i];
    if(!prior)return make(p,m,role);
    const old=prior[i],forward=m.pace>.01?(m.vx*m.x+m.vz*m.z)/m.pace:1,rate=stepRate(m.pace,forward);
    const advance=rate/(2*HZ)*ease(m.pace/.55);
    const feet=old.feet.map((f,j)=>{
     const side=j===0?-1:1,n=neutral(p,m.yaw,side,role),phase=(f.phase+advance)%1,wrap=phase<f.phase,duty=wrap?stanceDuty(m.pace):f.duty;
     const stationary=m.pace<.25,cut=Math.abs(angleDiff(m.yaw,old.yaw))>.25||m.plant>.62;
     const reach=Math.hypot(f.x-n.x,f.z-n.z),anchor=feasible(p,m.yaw,side,role,f);let forced=!wrap&&(f.forced||f.contact&&(reach>1.02||anchor.correction>.015||cut&&reach>.62));
     let contact=phase<duty&&!forced,from=f.from,x=f.x,z=f.z,y=f.y;
     if(stationary){
      const gap=Math.hypot(f.x-n.x,f.z-n.z);
      // Slow settle rather than jump to neutral on a stop.
      if(gap>.08){const alpha=Math.min(.28,.075/gap);x=mix(f.x,n.x,alpha);z=mix(f.z,n.z,alpha);y=.065+Math.min(.045,gap*.10);contact=false;}
      else {y=.065;contact=true;}
      const legal=feasible(p,m.yaw,side,role,{x,z});if(legal.correction>1e-6){contact=false;y=Math.max(y,.065+Math.min(.07,legal.correction*.10));x=legal.x;z=legal.z;}return {x,z,y,phase,duty,contact,from:{x,z},forced:false,correction:legal.correction};
     }
     if(contact){
      // The exact causal crossing occurred between the two observed samples.
      // Complete the prior swing at that touchdown, then fix the anchor.
      // A stopped foot may already be grounded at phase wrap. Do not
      // replant a grounded anchor as if the preceding step was a swing.
      if(wrap&&advance>1e-8&&!f.contact){
       const fraction=clamp((1-f.phase)/advance,0,1),touchRoot={x:mix(old.root.x,p.x,fraction),z:mix(old.root.z,p.z,fraction)};
       const touchYaw=old.yaw+angleDiff(m.yaw,old.yaw)*fraction,g=target(touchRoot,{...m,yaw:touchYaw},side,role,rate,duty);
       x=g.x;z=g.z;
      }
      y=.065;from={x,z};
     }else{
      if(f.contact||wrap){from={x:f.x,z:f.z};}
      const g=target(p,m,side,role,rate,duty);
      const u=forced?clamp((phase-f.phase+advance)/(1-duty),0,1):clamp((phase-duty)/(1-duty),0,1);
      // Forced release is a short causal reposition rather than a planted slide.
      const s=forced?Math.min(.35,.12+advance*3):ease(u);
      x=forced?mix(f.x,g.x,s):mix(from.x,g.x,s);z=forced?mix(f.z,g.z,s):mix(from.z,g.z,s);
      y=.065+Math.sin(Math.PI*(forced?Math.max(.15,Math.min(.85,u)):u))**2*(role==='ol'||role==='ru'?.10:.17)*ease(m.pace/2);
     }
     const legal=feasible(p,m.yaw,side,role,{x,z});if(legal.correction>1e-6){if(contact){contact=false;forced=true;from={x,z};}x=legal.x;z=legal.z;y=Math.max(y,.065+Math.min(.07,legal.correction*.10));}
     return {x,z,y,phase,duty,contact,from,forced,correction:legal.correction};
    });
    // Causal support/loading estimate from real root acceleration and
    // near-ground feet. Smooth in world space before converting to the
    // current heading, so direction changes do not flip the chest.
    const accelX=mix(old.accelX,clamp((m.vx-old.vx)*HZ,-28,28),.22),accelZ=mix(old.accelZ,clamp((m.vz-old.vz)*HZ,-28,28),.22);
    let wx=0,wz=0,total=0;
    for(const f of feet){const weight=1-ease((f.y-.065)/.10);wx+=(f.x-p.x)*weight;wz+=(f.z-p.z)*weight;total+=weight;}
    const supportX=wx/Math.max(1,total),supportZ=wz/Math.max(1,total);
    const speedGate=ease(m.pace/2),targetX=clamp((accelX*.004+supportX*.065+m.vx*.009)*speedGate,-.17,.17),targetZ=clamp((accelZ*.004+supportZ*.065+m.vz*.009)*speedGate,-.17,.17);
    return {phase:old.phase+advance,yaw:m.yaw,pace:m.pace,root:{x:p.x,z:p.z},feet,vx:m.vx,vz:m.vz,accelX,accelZ,balanceX:mix(old.balanceX,targetX,.25),balanceZ:mix(old.balanceZ,targetZ,.25)};
   }));
  }
 }
 function sample(time,pointsAtTime=null,motionAtTime=null){
  const tick=Math.max(0,time)*HZ,k=Math.floor(tick),u=tick-k;extend(k);const a=frames[k],b=frames[Math.max(0,k-1)];
  const pts=pointsAtTime||read(time),motion=motionAtTime||motionRead(time);
  return a.map((row,i)=>({feet:row.feet.map((f,j)=>{const q=b[i].feet[j],raw={x:mix(q.x,f.x,u),z:mix(q.z,f.z,u)},safe=feasible(pts[i],motion[i].yaw,j===0?-1:1,roles[i],raw),correction=safe.correction;
    return {x:safe.x,z:safe.z,y:Math.max(mix(q.y,f.y,u),.065+Math.min(.07,correction*.10)),contact:f.contact&&q.contact&&correction<1e-6,phase:f.phase,duty:f.duty,correction,early:!!f.forced&&f.phase<f.duty};}),phase:mix(b[i].phase,row.phase,u),balanceX:mix(b[i].balanceX,row.balanceX,u),balanceZ:mix(b[i].balanceZ,row.balanceZ,u)}));
 }
 sample.frameCount=()=>frames.length;sample.copyPrefix=count=>frames.slice(0,count);return sample;
}
const api={create,stepRate,stanceDuty,neutral,horizontal,feasible};if(typeof module!=='undefined')module.exports=api;else scope.PGEngine2GroundContacts=api;
})(typeof window!=='undefined'?window:globalThis);
