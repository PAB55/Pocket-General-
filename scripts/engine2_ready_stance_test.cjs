'use strict';
// Use actual generated physical clips. Rendering does not modify the
// authoritative trajectory, ball, stance feet or any contact event.
const assert=require('node:assert/strict');
const W=require('../engine/simulation-worker'),T=require('../engine/engine2-timeline'),M=require('../engine/engine2-motion'),S=require('../engine/engine2-scene'),R=require('../engine/engine2-players3d'),B=require('../engine/engine2-live-preview'),skin=require('../engine/engine2-skinned-quarterback');
const baseline=process.env.PG_BASELINE_MESH?require(process.env.PG_BASELINE_MESH):R;
const jobs=[...[-1,0,1].map(i=>[T.demoInput(i),{kind:'render-pass-timeline',receiver:1,type:'bullet',releaseTick:105}]),...['INSIDE ZONE','OUTSIDE ZONE','POWER','COUNTER'].flatMap(name=>[-1,1].map(d=>[T.demoRunInput(name,d,443011),{kind:'render-run-timeline'}]))];
const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
const sub=(a,b)=>a.map((n,i)=>n-b[i]),mag=a=>Math.hypot(...a);
const values=r=>[r.torso,r.head,...r.limbs.flatMap(l=>[l.shoulder,l.elbow,l.hand])];
let poses=0,changed=0,guarded=0,lateExact=0,maxDelta=0,maxJointDelta=0,displacements=[],maxSkinDelta=0;
for(const [input,job] of jobs){
 const result=W.calculateSimulation(input,job),clip=result.version===3?T.createRunTimeline(result):T.createPlayTimeline(result),track=M.buildMotionTrack(clip),past=Array(22).fill(null),pastSkin=Array(22).fill(null);
 for(let j=0;j<=60;j++){
  const t=j/60,xy=clip.createPose(),loc=track.createPose(),contact=S.createRunPose();clip.sampleInto(t,xy);track.sampleInto(t,loc);S.sampleRunPose(clip,t,xy,contact);
  const action=R.ballPose(clip,t);action.showBall=false;const ready={...action,readyStance:1-smooth(t/.45)},original=JSON.stringify([Array.from(xy),Array.from(loc),Array.from(contact.kind),Array.from(contact.weight),action]);
  for(let i=0;i<22;i++){
   const e=clip.entities[i],old=baseline.rig(e,xy,loc,contact,i,action,true,true),now=R.rig(e,xy,loc,contact,i,ready,true,true);poses++;
   assert.deepEqual(old.pelvis,now.pelvis);assert.equal(old.angle,now.angle);assert.deepEqual(old.ballPoint,now.ballPoint);
   for(let k=0;k<2;k++)for(const key of ['hip','knee','foot'])assert.deepEqual(old.limbs[k][key],now.limbs[k][key]);
   if(t>=.45){assert.deepEqual(old,now);lateExact++;}
   if(action.owner===i||old.braced===1||old.down||old.stagger||action.exchangeWith===i&&action.exchange>0){assert.deepEqual(old,now);guarded++;}
   if(JSON.stringify(old)!==JSON.stringify(now))changed++;
   const o=values(old),n=values(now),delta=n.map((v,k)=>sub(v,o[k]));for(const d of delta)maxJointDelta=Math.max(maxJointDelta,mag(d));
   if(past[i])for(let k=0;k<delta.length;k++){const d=mag(sub(delta[k],past[i][k]));maxDelta=Math.max(maxDelta,d);displacements.push(d);}
   past[i]=delta;
   const rig=skin.retargetArms(now,e);
   for(const p of values(rig))assert(p.every(Number.isFinite));
   const oldSkin=skin.retargetArms(old,e),skinDelta=values(rig).map((p,j)=>sub(p,values(oldSkin)[j]));
   if(pastSkin[i])for(let k=0;k<skinDelta.length;k++)maxSkinDelta=Math.max(maxSkinDelta,mag(sub(skinDelta[k],pastSkin[i][k])));
   pastSkin[i]=skinDelta;
  }
  assert.equal(JSON.stringify([Array.from(xy),Array.from(loc),Array.from(contact.kind),Array.from(contact.weight),action]),original);
 }
}
const q={x:0,z:-5},players=Array.from({length:21},(_,i)=>({p:{x:i%7,z:Math.floor(i/7)},d:i<11,l:i>=7&&i<16,pose:{}})),u={offense:{},defense:{}};
const a=B.frame(q,{},players,u,0,null,true,false),b=B.frame(q,{},players,u,.45,null,true,false);
assert.equal(a.action.readyStance,1);assert(!Object.hasOwn(b.action,'readyStance'));assert.deepEqual(a.xy,b.xy);assert.deepEqual(a.motion,b.motion);
assert(changed>100&&guarded>100&&lateExact>100);assert(maxDelta<.05,'Ready stance correction added an abrupt pose change: '+maxDelta);
assert(maxSkinDelta<.05,"Skin correction added an abrupt elbow or hand movement: "+maxSkinDelta);displacements.sort((a,b)=>a-b);console.log({poses,changed,guarded,lateExact,maxJointDelta,maxCorrectionPerFrame:maxDelta,maxSkinCorrectionPerFrame:maxSkinDelta,p95CorrectionPerFrame:displacements[Math.floor(displacements.length*.95)],exactLegAndBallAnchors:true});
