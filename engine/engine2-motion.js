'use strict';
(function(scope){
 // Presentation-only motion descriptors, derived from an immutable physics replay.
 // Each player: heading x/z, speed (yd/s), signed acceleration (yd/s²),
 // turn rate (rad/s), accumulated travel (yd), plant weight, stride weight.
 const STRIDE=8,HZ=30,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 function buildMotionTrack(timeline){
  const n=timeline.entities.length,count=Math.ceil(timeline.limit*HZ)+1;
  const coords=Array.from({length:count},(_,i)=>timeline.sampleInto(Math.min(i/HZ,timeline.limit),timeline.createPose()));
  const times=Array.from({length:count},(_,i)=>Math.min(i/HZ,timeline.limit));
  const values=new Float32Array(count*n*STRIDE);
  const velocities=new Float32Array(count*n*2);
  for(let k=0;k<count;k++){
   const a=Math.max(0,k-2),b=Math.min(count-1,k+2),dt=times[b]-times[a];
   for(let j=0;j<n*2;j++)velocities[k*n*2+j]=dt>0?(coords[b][j]-coords[a][j])/dt:0;
  }
  for(let i=0;i<n;i++){
   let hx=0,hz=timeline.entities[i].team==='offense'?1:-1,travel=0;
   for(let k=0;k<count;k++){
    const offset=(k*n+i)*STRIDE,j=(k*n+i)*2,vx=velocities[j],vz=velocities[j+1],speed=Math.hypot(vx,vz);
    const dt=k?times[k]-times[k-1]:0,oldx=hx,oldz=hz;
    if(k)travel+=Math.hypot(coords[k][i*2]-coords[k-1][i*2],coords[k][i*2+1]-coords[k-1][i*2+1]);
    // Hold heading at rest; limit angular slew to avoid a one-frame visual flip.
    if(speed>.25&&dt>0){
     const delta=Math.atan2(hz*vx-hx*vz,hx*vx+hz*vz),a=clamp(delta,-dt*12,dt*12);
     hx=oldx*Math.cos(a)+oldz*Math.sin(a);hz=oldz*Math.cos(a)-oldx*Math.sin(a);
    }
    const a=Math.max(0,k-2),b=Math.min(count-1,k+2),span=times[b]-times[a];
    const speedAt=f=>Math.hypot(velocities[(f*n+i)*2],velocities[(f*n+i)*2+1]);
    const accel=span>0?(speedAt(b)-speedAt(a))/span:0;
    const turn=dt>0?Math.atan2(oldz*hx-oldx*hz,oldx*hx+oldz*hz)/dt:0;
    const plant=clamp(Math.max(-accel/15,Math.abs(turn)/9*clamp(speed/4,0,1)),0,1);
    const stride=clamp(speed/8,0,1)*(1-.65*plant);
    values.set([hx,hz,speed,accel,turn,travel,plant,stride],offset);
   }
  }
  function sampleInto(time,out){
   if(!Number.isFinite(time)||!(out instanceof Float32Array)||out.length!==n*STRIDE)throw Error('Invalid motion sample');
   const t=clamp(time,0,timeline.limit),a=Math.min(count-1,Math.floor(t*HZ)),b=Math.min(count-1,a+1),span=times[b]-times[a],u=span>0?clamp((t-times[a])/span,0,1):0;
   for(let i=0;i<out.length;i++){const p=values[a*out.length+i],q=values[b*out.length+i];out[i]=p+(q-p)*u;}
   // Normalize interpolated heading without changing the physical location.
   for(let i=0;i<n;i++){const j=i*STRIDE,d=Math.hypot(out[j],out[j+1]);if(d>0){out[j]/=d;out[j+1]/=d;}}
   return out;
  }
  return Object.freeze({hz:HZ,stride:STRIDE,createPose:()=>new Float32Array(n*STRIDE),sampleInto});
 }
 function limbPose(travel,stride,plant){
  const phase=travel*2*Math.PI/2.2,swing=Math.sin(phase)*stride;
  return {swing,reach:.32+.48*stride,spread:.42+.19*plant,compression:1-.18*plant};
 }
 const api={buildMotionTrack,limbPose,STRIDE};
 if(typeof module!=='undefined')module.exports=api;else scope.PGEngine2Motion=api;
})(typeof window!=='undefined'?window:globalThis);
