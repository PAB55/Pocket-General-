'use strict';
const assert=require('node:assert/strict');
const {createTriangleWriter}=require('../engine/helmet-gpu');
const timeline=require('../engine/engine2-timeline'),worker=require('../engine/simulation-worker');
const motion=require('../engine/engine2-motion'),scene=require('../engine/engine2-scene'),model=require('../engine/engine2-players3d');
function expanded(writer){
 const data=writer.data(),idx=writer.indices(),out=new Float32Array(idx.length*6);
 for(let i=0;i<idx.length;i++)out.set(data.subarray(idx[i]*6,idx[i]*6+6),i*6);
 return out;
}
const standard=createTriangleWriter(),indexed=createTriangleWriter(65536,true);
function check(faces){
 for(const w of [standard,indexed]){w.reset();assert(w.append(faces,1,160));}
 assert.equal(standard.count,indexed.count);
 assert.deepEqual(expanded(indexed),standard.data());
 return [standard.data().byteLength,indexed.data().byteLength+indexed.indices().byteLength];
}
const face={color:0x491f03,points:[{x:1,y:2,depth:8},{x:3,y:9,depth:8},{x:9,y:3,depth:9},{x:10,y:4,depth:9}]};
for(const budget of [6,12]){
 const w=createTriangleWriter(budget,true);
 assert(w.append([face],1,160));
 for(const bad of [{...face,color:'invalid'},{...face,points:[...face.points,{x:2,y:3,depth:161}]}]){
  const a=w.data().slice(),b=w.indices().slice();
  assert.equal(w.append([face,bad],1,160),false);
  assert.deepEqual(w.data(),a);assert.deepEqual(w.indices(),b);
 }
}
const limit=createTriangleWriter(65536,true), tri={...face,points:face.points.slice(0,3)};
assert(limit.append(Array(21845).fill(tri),1,160));assert.equal(limit.count,65535);
assert.equal(limit.indices()[65534],65534);
assert.equal(limit.append([tri],1,160),false);assert.equal(limit.count,65535);
assert.throws(()=>createTriangleWriter(65537,true),/budget/);
const jobs=[...[-1,0,1].map(i=>[timeline.demoInput(i),{kind:'render-pass-timeline',receiver:1,type:'bullet',releaseTick:105}]),
 ...['INSIDE ZONE','OUTSIDE ZONE','POWER','COUNTER'].flatMap(name=>[-1,1].map(d=>[timeline.demoRunInput(name,d,443011),{kind:'render-run-timeline'}]))];
let n=0,oldBytes=0,newBytes=0;
for(const [input,job] of jobs){
 const sim=worker.calculateSimulation(input,job),clip=sim.version===3?timeline.createRunTimeline(sim):timeline.createPlayTimeline(sim),track=motion.buildMotionTrack(clip);
 for(const frac of [0,.18,.38,.58,.78,1]){
  const at=clip.limit*frac,pose=clip.createPose(),loc=track.createPose(),c=scene.createRunPose();
  clip.sampleInto(at,pose);track.sampleInto(at,loc);scene.sampleRunPose(clip,at,pose,c);
  for(const mode of ['wide','detail']){
   const cam=scene.cameraFor(mode,pose[1],clip.spot),{faces}=model.buildFaces(clip,pose,loc,c,384,400,cam,scene.project,{showBall:false},false,true,'pads-motion');
   const [a,b]=check(faces);
   oldBytes+=a;newBytes+=b;n++;
  }
 }
}
console.log({identicalExpandedFrames:n,oldBytes,newBytes,savedPercent:100*(1-newBytes/oldBytes)});
