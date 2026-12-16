'use strict';
const assert=require('node:assert/strict'),api=require('../engine/engine2-timeline'),worker=require('../engine/simulation-worker'),scene=require('../engine/engine2-scene');
const {CONTACT:C}=scene,out=scene.createRunPose(),pose=new Float32Array(44);
pose[22]=1;pose[24]=2;pose[26]=3;
const test={play:{owner:5},blocksAt(t){return t>=1&&t<2?[[6,13],[7,13],[6,11]]:[]},events:[{kind:'cut',at:1.1},{kind:'broken',at:1.2,defender:11},{kind:'tackle',at:1.29,defender:12}]};
const observe=(time,t=test)=>scene.sampleRunPose(t,time,pose,out);
observe(.9);assert(out.kind.every(v=>v===C.free));
observe(1.001);assert.equal(out.kind[6],C.block);assert.equal(out.partner[6],11);assert.equal(out.partner[13],6);assert(out.weight[6]<.7);
observe(1.055);assert.equal(out.weight[6],1);
observe(1.15);assert.equal(out.kind[5],C.cut);
observe(1.24);assert.equal(out.kind[5],C.runnerThrough);assert.equal(out.kind[11],C.broken);
observe(1.29);assert.equal(out.kind[5],C.runnerDown);assert.equal(out.kind[12],C.tackle);
observe(2);assert(out.kind.every(v=>v===C.free));
observe(1.29,{});assert(out.kind.every(v=>v===C.free));
let checked=0,breaks=0,tackles=0,blocks=0;
const capture=t=>[...t.kind,...t.partner,...t.weight];
for(const c of ['INSIDE ZONE','OUTSIDE ZONE','POWER','COUNTER'])for(const d of [-1,1])for(const seed of [1,4,7,12,83,443011]){
 const t=api.createRunTimeline(worker.calculateSimulation(api.demoRunInput(c,d,seed),{kind:'render-run-timeline'}));
 const events=t.events.filter(e=>e.kind==='tackle'||e.kind==='broken');
 const audit=[t.play.mesh??0,...events.map(x=>x.at),t.limit];
 for(const at of audit){
  t.sampleInto(at,pose);const snapshot=pose.slice(),first=capture(observe(at,t));
  observe(t.limit,t);observe(0,t);
  assert.deepEqual(capture(observe(at,t)),first);
  assert.deepEqual(pose,snapshot);
  assert(out.weight.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
  if(t.blocksAt(at).length)blocks++;
  if(out.kind.includes(C.tackle))tackles++;
  if(out.kind.includes(C.broken))breaks++;
  checked++;
 }
}
assert(checked>100&&tackles>0&&breaks>0&&blocks>0);
console.log({clips:48,checked,blocks,tackles,breaks,noFuturePose:true,positionAnchorsUnchanged:true});
