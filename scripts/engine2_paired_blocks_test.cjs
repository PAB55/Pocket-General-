'use strict';
const assert=require('node:assert/strict');
const bridge=require('../engine/engine2-live-preview');
const worker=require('../engine/simulation-worker');
const timeline=require('../engine/engine2-timeline');
const model=require('../engine/engine2-players3d');
const uniforms={offense:{},defense:{}};
const totals={clips:0,frames:0,pairs:0,unilateralBefore:0,unilateralAfter:0,meshFrames:0};
for(const run of ['INSIDE ZONE','OUTSIDE ZONE','POWER','COUNTER'])for(const dir of [-1,1])for(const seed of [4,443011]){
 const raw=worker.calculateSimulation(timeline.demoRunInput(run,dir,seed),{kind:'render-run-timeline'});
 const clip=timeline.createRunTimeline(raw),xy=clip.createPose();
 for(let k=0;k/60<=clip.limit;k++){
  const at=k/60;clip.sampleInto(at,xy);
  const records=clip.entities.map((e,i)=>({p:{x:xy[2*i],z:xy[2*i+1]},d:e.team==='defense',l:['OL','RUSH'].includes(e.role),pose:{}}));
  for(const current of records.filter(a=>a.l)){
   let best=1.95;
   for(const other of records.filter(a=>a.l&&a.d!==current.d)){
    const gap=Math.hypot(current.p.x-other.p.x,current.p.z-other.p.z);
    if(gap<best){best=gap;current.pose.contact=other.p;current.pose.engaged=true;}
   }
  }
  const [qb,...players]=records,old=bridge.frame(qb.p,qb.pose,players,uniforms,at,clip.play.mesh,true,false);
  const next=bridge.frame(qb.p,qb.pose,players,uniforms,at,clip.play.mesh,true,true);
  assert.deepEqual(next.xy,old.xy);assert.deepEqual(next.motion,old.motion);assert.deepEqual(next.action,old.action);
  assert.deepEqual(next.contact,bridge.frame(qb.p,qb.pose,players,uniforms,at,clip.play.mesh,true,true).contact);
  for(let i=0;i<records.length;i++)for(const [name,part] of [['unilateralBefore',old.contact],['unilateralAfter',next.contact]]){
   if(part.kind[i]!==1)continue;
   const partner=part.partner[i],opposite=partner>=0&&part.kind[partner]===1&&part.partner[partner]===i;
   if(!opposite)totals[name]++;
   if(part===next.contact){
    assert(opposite&&records[i].d!==records[partner].d);
    assert.equal(part.weight[i],part.weight[partner]);
    if(i<partner)totals.pairs++;
   }
  }
  if(k%25===0){
   const cam={top:40,depth:48},project=(x,z)=>({x:210+x*6,y:280-z*5,scale:.9});
   const mesh=model.buildFaces(next.timeline,next.xy,next.motion,next.contact,420,378,cam,project,next.action);
   assert(mesh.faces.length>1000&&!next.action.showBall);totals.meshFrames++;
  }
  totals.frames++;
 }
 totals.clips++;
}
// Even reciprocal line poses yield to a resolved tackle and the carrier's pose.
const people=Array.from({length:21},(_,i)=>({p:{x:i+1,z:0},pose:{}}));
const r=people[0],b=people[1];
Object.assign(r,{l:true,d:true,pose:{engaged:true,tackleActor:.8,contact:b.p}});
Object.assign(b,{l:true,d:false,pose:{engaged:true,tackle:.8,carry:true,contact:r.p}});
const tackle=bridge.frame({x:0,z:-6},{},people,uniforms,1,null,true,true);
assert.equal(tackle.contact.kind[1],4);assert.equal(tackle.contact.kind[2],6);
assert.equal(tackle.action.owner,2);assert.equal(tackle.action.showBall,false);
assert(totals.pairs>0&&totals.unilateralBefore>0&&totals.unilateralAfter===0,totals);
console.log(totals);
