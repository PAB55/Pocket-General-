'use strict';
const assert=require('node:assert/strict'),T=require('../engine/engine2-timeline'),W=require('../engine/simulation-worker'),G=require('../engine/tactical-locomotion'),F=require('../engine/engine2-ground-contacts'),B=require('../engine/engine2-live-preview'),M=require('../engine/engine2-players3d'),S=require('../engine/engine2-skinned-quarterback');
const h=F.horizontal,dt=1/60,extent=[],delta=[],headSteps=[],guarded=[];
const clips=[...Array.from({length:8},(_,i)=>[T.demoInput(i%3-1,550114+i),{kind:'render-pass-timeline',receiver:1,type:'touch',releaseTick:82}]),...['INSIDE ZONE','OUTSIDE ZONE','POWER','COUNTER'].flatMap(run=>[-1,1].map(direction=>[T.demoRunInput(run,direction,443011),{kind:'render-run-timeline'}]))];
for(const [input,job] of clips){
 const raw=W.calculateSimulation(input,job),clip=raw.version===3?T.createRunTimeline(raw):T.createPlayTimeline(raw),pos=clip.createPose(),read=t=>{clip.sampleInto(t,pos);return clip.entities.map((_,i)=>({x:pos[i*2],z:pos[i*2+1]}))},roles=clip.entities.map(e=>e.role==='QB'?'qb':e.role==='OL'?'ol':e.role==='RUSH'?'ru':e.role==='COVER'?'cv':'rx'),track=G.createTrack(roles,read,null,true),feet=F.create(roles,read,track),prev=new Map(),anchor=feet(1);
 for(let k=0;k<=Math.floor(clip.limit/dt);k++){
  const t=k*dt,pts=read(t),m=track(t),f=feet(t),pose=i=>({pace:m[i].pace,run:Math.min(1,m[i].pace/8.5),heading:{x:m[i].x,z:m[i].z},plant:m[i].plant,armGuard:0});
  const players=pts.slice(1).map((p,j)=>({p,d:clip.entities[j+1].team==='defense',l:['OL','RUSH'].includes(clip.entities[j+1].role),i:j,pose:pose(j+1)}));
  const v=B.frame(pts[0],pose(0),players,{offense:{},defense:{}},t,null,true,false,m.map((x,i)=>({...x,footLock:f[i]})));
  const base={...v.action,footLocks:f.map(({balanceX,balanceZ,...p})=>p)};
  for(let i=0;i<22;i++){
   const e=v.timeline.entities[i],a=M.rig(e,v.xy,v.motion,v.contact,i,base,true,true,h),b=M.rig(e,v.xy,v.motion,v.contact,i,v.action,true,true,h);
   assert.deepEqual(a.pelvis,b.pelvis);assert.equal(a.angle,b.angle);assert.deepEqual(a.ballPoint,b.ballPoint);
   for(let j=0;j<2;j++)for(const key of ['foot','hip','knee'])assert.deepEqual(a.limbs[j][key],b.limbs[j][key]);
   const d=b.head.map((x,j)=>x-a.head[j]);extent.push(Math.hypot(...d));const p=prev.get(i);if(p)delta.push(Math.hypot(...d.map((x,j)=>x-p[j])));prev.set(i,d);
   if(e.role==='SKILL'&&Math.hypot(...d)>.001){assert(Math.hypot(...d)<.18);headSteps.push(Math.hypot(...d));const locked={...e,armGuard:1};assert.deepEqual(M.rig(locked,v.xy,v.motion,v.contact,i,base,true,true,h),M.rig(locked,v.xy,v.motion,v.contact,i,v.action,true,true,h));guarded.push(i);}
   // Rotation, not stretching the shoulder/neck link.
   assert(Math.abs(Math.hypot(...a.torso.map((x,j)=>x-a.pelvis[j]))-Math.hypot(...b.torso.map((x,j)=>x-b.pelvis[j])))<1e-7);
  }
 }
 assert.deepEqual(feet(1),anchor);
}
const q=(x,p)=>x.slice().sort((a,b)=>a-b)[Math.ceil(x.length*p)-1];
assert(headSteps.length>1000,headSteps.length);assert(q(delta,.95)<.02&&Math.max(...delta)<.075,{p95:q(delta,.95),max:Math.max(...delta)});
console.log(JSON.stringify({clips:clips.length,frames:extent.length,movingUpperPoses:headSteps.length,guarded:guarded.length,headDisplacementP95:q(headSteps,.95),headDisplacementMax:Math.max(...headSteps),deltaP95:q(delta,.95),deltaMax:Math.max(...delta)}));
