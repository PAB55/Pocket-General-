'use strict';
// Profile identical pass/run positions and poses with the baseline and candidate
// renderer code. This is CPU-side model generation + vertex packing, not FPS.
const assert=require('node:assert/strict');
const path=require('node:path');
const {performance}=require('node:perf_hooks');
const load=root=>({model:require(path.resolve(root,'engine/engine2-players3d.js')),gpu:require(path.resolve(root,'engine/helmet-gpu.js'))});
const baseline=load(process.argv[2]||'.'),candidate=load('.');
const {createPlayTimeline,createRunTimeline,demoInput,demoRunInput}=require('../engine/engine2-timeline');
const worker=require('../engine/simulation-worker');
const {buildMotionTrack}=require('../engine/engine2-motion');
const scene=require('../engine/engine2-scene');
const frames=[];
const cases=[
 ['pass',demoInput(1),{kind:'render-pass-timeline',receiver:1,type:'bullet',releaseTick:120}],
 ...['INSIDE ZONE','OUTSIDE ZONE','POWER','COUNTER'].map((name,i)=>['run',demoRunInput(name,i%2?1:-1,443011),{kind:'render-run-timeline'}])
];
for(const [kind,input,job] of cases){
 const raw=worker.calculateSimulation(input,job),clip=kind==='pass'?createPlayTimeline(raw):createRunTimeline(raw),motion=buildMotionTrack(clip);
 for(let i=0;i<16;i++){
  const t=clip.limit*i/15,pose=clip.createPose(),loc=motion.createPose(),contact=scene.createRunPose();
  clip.sampleInto(t,pose);motion.sampleInto(t,loc);scene.sampleRunPose(clip,t,pose,contact);
  const camera=scene.cameraFor('detail',pose[1],clip.spot),action=candidate.model.ballPose(clip,t);
  frames.push({args:[clip,pose,loc,contact,390,420,camera,scene.project,action,false],kind});
 }
}
const renderer=(modules,numeric)=>{
 const writer=modules.gpu.createTriangleWriter();
 return f=>{
  writer.reset();
  const {faces}=modules.model.buildFaces(...f.args,numeric);
  if(!writer.append(faces,1,160))throw Error('invalid mesh');
  return writer.data();
 };
};
const old=renderer(baseline,false),next=renderer(candidate,true);
let vertices=0;
for(const f of frames){
 const expected=Buffer.from(new Uint8Array(old(f).slice().buffer)),actual=Buffer.from(new Uint8Array(next(f).slice().buffer));
 assert(expected.equals(actual),'GPU vertex position, depth, color or draw order changed');
 vertices+=actual.length/24;
}
const vertex={x:0,y:0,depth:3},face={points:[vertex,{...vertex,x:1},{...vertex,y:1}],color:0x123456};
const validator=candidate.gpu.createTriangleWriter(12);
assert(validator.append([face],1,160));
const saved=validator.data().slice();
for(const bad of [{...face,color:0x1000000},{...face,color:-1},{...face,color:1.2},{...face,points:[vertex,null,vertex]}, {...face,points:[vertex,{...vertex,depth:Infinity},vertex]}]){
 assert(!validator.append([face,bad],1,160));
 assert.deepEqual(validator.data(),saved,'Failed append changed already queued data');
}
for(let rep=0;rep<2;rep++)for(const f of frames){old(f);next(f);}
const stats=(v)=>{v.sort((a,b)=>a-b);return {n:v.length,p50:+v[Math.ceil(v.length*.5)-1].toFixed(3),p95:+v[Math.ceil(v.length*.95)-1].toFixed(3)};};
for(const kind of ['pass','run']){
 const times={baseline:[],candidate:[]};
 for(let i=0;i<10;i++){
  for(const f of frames.filter(f=>f.kind===kind)){
   for(const [name,fn] of i%2?[['candidate',next],['baseline',old]]:[['baseline',old],['candidate',next]]){
    const start=performance.now();fn(f);times[name].push(performance.now()-start);
   }
  }
 }
 console.log(JSON.stringify({kind,baseline:stats(times.baseline),candidate:stats(times.candidate),unit:'ms'}));
}
console.log(JSON.stringify({byteIdenticalFrames:frames.length,vertices,rollbackChecks:5}));
