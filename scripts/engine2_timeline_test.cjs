'use strict';
const assert=require('node:assert/strict'),worker=require('../engine/simulation-worker.js'),api=require('../engine/engine2-timeline.js');
function verify(){
 const results=[];
 for(const direction of [0,-1,1])for(const seed of [443011,445011]){
  const input=api.demoInput(direction,seed),before=JSON.stringify(input),raw=worker.calculateSimulation(input),receipt=worker.calculateSimulation(input,{kind:'render-timeline'}),timeline=api.createTimeline(receipt),pose=timeline.createPose();
  assert.equal(JSON.stringify(input),before);assert.equal(timeline.entities.length,22);assert.equal(timeline.limit,raw.limit);assert.equal(receipt.contactTime,raw.contactTime);
  for(const at of [0,.5,1,Math.min(2,raw.limit),raw.limit]){
   assert.equal(timeline.sampleInto(at,pose),pose);assert(pose.every(Number.isFinite));
   const j=Math.floor(at*60+1e-8);
   if(Math.abs(at*60-j)<1e-7){const f=raw.sim[j],expected=[...f.rx,...f.ol,...f.ru,...f.cv];for(let i=0;i<expected.length;i++){assert(Math.abs(pose[2*i+2]-expected[i].x)<1e-5);assert(Math.abs(pose[2*i+3]-expected[i].z)<1e-5);}}
  }
  timeline.sampleInto(.125,pose);for(let i=0;i<44;i++)assert(Math.abs(pose[i]-(receipt.positions[7*44+i]+receipt.positions[8*44+i])/2)<1e-5);
  timeline.sampleInto(-1,pose);assert.equal(pose[0],0);assert.equal(pose[1],-5);
  timeline.sampleInto(2,pose);if(direction&&timeline.limit>2)assert.equal(Math.sign(pose[0]),direction);
  timeline.sampleInto(timeline.limit,pose);const end=Array.from(pose);timeline.sampleInto(100,pose);assert.deepEqual(Array.from(pose),end);
  assert.throws(()=>timeline.sampleInto(NaN,pose));assert.throws(()=>timeline.sampleInto(0,new Float32Array(2)));
  assert.throws(()=>api.createTimeline({...receipt,version:2}));assert.throws(()=>api.createTimeline({...receipt,positions:new Float32Array(1)}));assert.throws(()=>api.createTimeline({...receipt,entities:Array(22).fill(receipt.entities[0])}));
  results.push({direction,seed,limit:timeline.limit,frames:receipt.positions.length/44});
 }
 assert(api.project(10,20,420,420).x>api.project(-10,20,420,420).x);assert(api.project(0,20,420,420).y<api.project(0,0,420,420).y);
 return results;
}
module.exports=verify;if(require.main===module)console.log(verify());
