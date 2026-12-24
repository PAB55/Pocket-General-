'use strict';
const assert=require('node:assert/strict'),{performance}=require('node:perf_hooks');
const timeline=require('../engine/engine2-timeline'),worker=require('../engine/simulation-worker'),motion=require('../engine/engine2-motion'),scene=require('../engine/engine2-scene'),model=require('../engine/engine2-players3d'),resident=require('../engine/engine2-resident-mesh'),gpu=require('../engine/helmet-gpu');
const colors=[[[221,232,239],[229,239,252],[76,119,144],[62,96,120],[224,173,138]],[[194,51,65],[112,28,51],[248,178,183],[76,32,49],[185,126,102]]];
const jobs=[...[-1,0,1].map(i=>[timeline.demoInput(i),{kind:'render-pass-timeline',receiver:1,type:'bullet',releaseTick:105}]),...['INSIDE ZONE','OUTSIDE ZONE','POWER','COUNTER'].flatMap(name=>[-1,1].map(d=>[timeline.demoRunInput(name,d,443011),{kind:'render-run-timeline'}]))];
const writer=gpu.createPackedIndexedWriter(),frames=[],sample=resident.createFrame(),samples=[];
for(let k=0;k<resident.meshes.length;k++){const {vertices,indices}=resident.indexedMeshes[k],src=resident.meshes[k];let j=0;for(const i of indices)for(let c=0;c<7;c++)assert.equal(vertices[i*7+c],src[j++]);assert.equal(j,src.length);}
const project=(x,z,w,h,c)=>{const u=(c.top-z)/c.depth,den=1-.32*Math.max(-.5,Math.min(1.15,u)),v=.68*u/den;return {x:w/2+x*((w-4)/(160/3))*(.83+.17*v),y:h*v,scale:.70/den}};
let oldBytes=0,newBytes=0,oldTris=0,newTris=0;
for(const [input,job] of jobs){
 const raw=worker.calculateSimulation(input,job),clip=raw.version===3?timeline.createRunTimeline(raw):timeline.createPlayTimeline(raw),track=motion.buildMotionTrack(clip);
 const entities=clip.entities.map(e=>({...e,palette:colors[e.team==='defense'?1:0]}));
 for(const f of [0,.18,.38,.58,.78,1]){
  const xy=clip.createPose(),loc=track.createPose(),contact=scene.createRunPose(),at=clip.limit*f;
  clip.sampleInto(at,xy);track.sampleInto(at,loc);scene.sampleRunPose(clip,at,xy,contact);
  const data={timeline:{entities},xy,motion:loc,contact,action:{showBall:false}};
  const old=Array.from(xy);
  for(const mode of ['wide','detail']){
   const cam=scene.cameraFor(mode,xy[1],clip.spot),args=[data,model,384,400,cam,project];
   const a=model.buildFaces(data.timeline,xy,loc,contact,384,400,cam,project,data.action,false,true,'pads-motion',{horizontal:1.42,vertical:1.18});
   const b=resident.buildInto(sample,...args),counts=Array.from(b.counts),snap=b.streams.map((s,k)=>s.slice(0,counts[k]*resident.stride));
   assert.deepEqual(a.silhouettes,b.silhouettes);assert.deepEqual(Array.from(xy),old);
   assert(snap.every(s=>s.every(Number.isFinite)));assert.equal(b.counts[1],b.counts[2]);assert.equal(b.counts[0],13*b.counts[1]);assert.equal(b.silhouettes.length,b.counts[1]);
   const replay=resident.buildInto(sample,...args);for(let k=0;k<3;k++)assert.deepEqual(snap[k],replay.streams[k].slice(0,counts[k]*resident.stride));
   writer.reset();assert(writer.append(a.faces,1,160));oldBytes+=writer.data().length+writer.indices().byteLength;oldTris+=writer.count/3;
   newBytes+=snap.reduce((sum,x)=>sum+x.byteLength,0);newTris+=counts.reduce((sum,x,k)=>sum+x*resident.meshes[k].length/21,0);
   samples.push(args);
  }
 }
}
console.log({matchedFrames:samples.length,staticBytes:resident.staticBytes,oldBytes,newBytes,removedUploadPercent:100*(1-newBytes/oldBytes),oldTris,newTris,drawCalls:3,exactGroundAnchors:true,deterministic:true});
const res={old:[],resident:[]};for(let run=0;run<6;run++)for(const k of (run%2?['resident','old']:['old','resident']))for(const args of samples){let t=performance.now();
 if(k==='resident')resident.buildInto(sample,...args);else{let [d,,w,h,c,p]=args;const a=model.buildFaces(d.timeline,d.xy,d.motion,d.contact,w,h,c,p,d.action,false,true,'pads-motion',{horizontal:1.42,vertical:1.18});writer.reset();assert(writer.append(a.faces,1,160));}
 res[k].push(performance.now()-t);}
for(const [k,v] of Object.entries(res)){v.sort((a,b)=>a-b);console.log(k,{n:v.length,p50:v[Math.floor(v.length*.5)],p95:v[Math.floor(v.length*.95)]});}
