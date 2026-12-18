'use strict';
// Verify exact Float32 position and decoded color for adjacent vertex formats.
const assert=require('node:assert/strict');
const path=require('node:path');
const load=root=>({model:require(path.resolve(root,'engine/engine2-players3d.js')),gpu:require(path.resolve(root,'engine/helmet-gpu.js'))});
const modules=load(path.join(__dirname,'..'));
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
  const camera=scene.cameraFor('detail',pose[1],clip.spot),action=modules.model.ballPose(clip,t);
  frames.push({args:[clip,pose,loc,contact,390,420,camera,scene.project,action,false],kind});
 }
}
const render=(frame,packed)=>{
 const writer=modules.gpu.createTriangleWriter(65536,packed);
 const {faces}=modules.model.buildFaces(...frame.args,true);
 assert(writer.append(faces,1,160));
 return writer.data();
};
let vertices=0,oldBytes=0,newBytes=0;
for(const frame of frames){
 const full=render(frame,false),compact=render(frame,true),positions=new Float32Array(compact.buffer,compact.byteOffset,compact.byteLength/4);
 assert.equal(full.length/6,compact.byteLength/16);
 for(let i=0;i<full.length/6;i++){
  for(let j=0;j<3;j++){assert.equal(full[i*6+j],positions[i*4+j]);assert.equal(full[i*6+3+j],Math.fround(compact[i*16+12+j]/255));}
  assert.equal(compact[i*16+15],0);
 }
 vertices+=full.length/6;oldBytes+=full.byteLength;newBytes+=compact.byteLength;
}
const p=[{x:0,y:0,depth:2},{x:1,y:0,depth:3},{x:0,y:1,depth:4}],w=modules.gpu.createTriangleWriter(3,true);
for(let n=0;n<256;n++){
 w.reset();assert(w.append([{points:p,color:'rgb('+n+', '+(255-n)+', '+n+')'}],1,160));
 assert.deepEqual(Array.from(w.data().slice(12,16)),[n,255-n,n,0]);
 assert.equal(w.count,3);const before=w.data().slice();
 assert(!w.append([{points:p,color:'#012345'}],1,160));assert.deepEqual(w.data(),before);
}
w.reset();assert(!w.append([{points:p,color:'rgb(256, 1, 1)'}],1,160));assert.equal(w.count,0);
assert(!w.append([{points:[...p.slice(0,2),{x:0,y:0,depth:Infinity}],color:0}],1,160));assert.equal(w.count,0);
console.log({frames:frames.length,vertices,oldBytes,newBytes,rgbValues:256});
