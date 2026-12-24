'use strict';
const assert=require('node:assert/strict'),{performance}=require('node:perf_hooks');
const timeline=require('../engine/engine2-timeline'),worker=require('../engine/simulation-worker'),motion=require('../engine/engine2-motion'),scene=require('../engine/engine2-scene'),model=require('../engine/engine2-players3d'),resident=require('../engine/engine2-resident-mesh'),skin=require('../engine/engine2-skinned-quarterback');
const a=skin.asset(model),N=a.vertices.length/skin.stride,eps=2e-5;
const near=(p,q)=>p.every((v,i)=>Math.abs(v-q[i])<eps);
assert.equal(a.bindBones.length,15);assert(a.indices.every(x=>x<N));
let weighted=0;
const key=p=>Array.from(p).map(v=>Math.round(v*1e5)).join(',');
const verts=Array.from({length:N},(_,i)=>a.vertices.slice(i*skin.stride,(i+1)*skin.stride));
const seam=new Map(),graph=new Map(),material=new Map();
for(const v of verts){
 assert(v.every(Number.isFinite));assert(Number.isInteger(v[7])&&v[7]>=0&&v[7]<15&&Number.isInteger(v[8])&&v[8]>=0&&v[8]<15);
 assert(v[9]>=0&&v[10]>=0&&Math.abs(v[9]+v[10]-1)<1e-6);
 weighted+=+(v[7]!==v[8]&&v[9]>0&&v[10]>0);
 const k=key([...v.slice(0,3),...v.slice(7,11)]);if(!seam.has(k))seam.set(k,[]);seam.get(k).push(v);
}
for(let t=0;t<a.indices.length;t+=3){
 const vv=[verts[a.indices[t]],verts[a.indices[t+1]],verts[a.indices[t+2]]],ks=vv.map(v=>key(v.slice(0,3)));
 for(let i=0;i<3;i++){const k=ks[i];if(!graph.has(k))graph.set(k,new Set());for(let j=0;j<3;j++)graph.get(k).add(ks[j]);if(!material.has(k))material.set(k,new Set());material.get(k).add(vv[i][6]);}
}
const bodyMark=a.marks.find(m=>m.kind==='joinedPants').center[0],queue=[key(bodyMark)],visited=new Set(queue);
while(queue.length){for(const q of graph.get(queue.pop())||[])if(!visited.has(q)){visited.add(q);queue.push(q);}}
for(const m of a.marks.filter(x=>x.kind==='weightedKnee'))assert(visited.has(key(m.point)),'Both knee rings must connect to the same pants body');
assert([...visited].some(k=>material.get(k).has(0))&&[...visited].some(k=>material.get(k).has(3)),'Jersey and pants share joined waist topology');
assert(weighted>0);
const bindPose=skin.fillPose(skin.makePose(),a,a.bind,0,0);
for(const v of verts)assert(near(skin.cpuSkin(bindPose.matrices,v),v.slice(0,3)),'Bind pose identity');
const colors=[[[221,232,239],[229,239,252],[76,119,144],[62,96,120],[224,173,138]],[[194,51,65],[112,28,51],[248,178,183],[76,32,49],[185,126,102]]];
const jobs=[...[-1,0,1].map(i=>[timeline.demoInput(i),{kind:'render-pass-timeline',receiver:1,type:'bullet',releaseTick:105}]),...['INSIDE ZONE','OUTSIDE ZONE','POWER','COUNTER'].flatMap(name=>[-1,1].map(d=>[timeline.demoRunInput(name,d,443011),{kind:'render-run-timeline'}]))];
const project=(x,z,w,h,c)=>{const u=(c.top-z)/c.depth,den=1-.32*Math.max(-.5,Math.min(1.15,u)),v=.68*u/den;return {x:w/2+x*((w-4)/(160/3))*(.83+.17*v),y:h*v,scale:.70/den}};
const rigid=resident.createFrame(),skinFrame=resident.createFrame(),samples=[];let mapped=0,nonrigid=0,rigidBytes=0,skinnedBytes=0,skinDrawn=0,unchangedInputs=0;
for(const [input,job] of jobs){
 const raw=worker.calculateSimulation(input,job),clip=raw.version===3?timeline.createRunTimeline(raw):timeline.createPlayTimeline(raw),track=motion.buildMotionTrack(clip);
 const entities=clip.entities.map(e=>({...e,palette:colors[e.team==='defense'?1:0]}));
 for(const f of [0,.18,.38,.58,.78,1]){
  const xy=clip.createPose(),loc=track.createPose(),contact=scene.createRunPose(),at=clip.limit*f;
  clip.sampleInto(at,xy);track.sampleInto(at,loc);scene.sampleRunPose(clip,at,xy,contact);
  const action=model.ballPose(clip,at);action.showBall=false;
  const data={timeline:{entities},xy,motion:loc,contact,action};
  const original=JSON.stringify([Array.from(xy),Array.from(loc),Array.from(contact.kind),Array.from(contact.weight),action]);
  for(const mode of ['wide','detail']){
   const cam=scene.cameraFor(mode,xy[1],clip.spot),args=[data,model,384,400,cam,project];
   const old=resident.buildInto(rigid,...args),newer=resident.buildInto(skinFrame,...args,skin);
   assert.deepEqual(old.silhouettes,newer.silhouettes,'Ground anchors unchanged');
   if(newer.skin){
    skinDrawn++;
    // The prototype replaces exactly the QB's 13 segments, torso and helmet.
    assert.equal(old.counts[0]-newer.counts[0],13);assert.equal(old.counts[1]-newer.counts[1],1);assert.equal(old.counts[2]-newer.counts[2],1);
    assert.equal(newer.skin.anchor[0],xy[0]);assert.equal(newer.skin.anchor[1],xy[1]);
    const r=skin.retargetArms(model.rig(entities[0],xy,loc,contact,0,action,true,true),entities[0]),live=skin.bones(r),m=newer.skin.matrices;
    for(let b=0;b<15;b++)for(let k=0;k<2;k++){assert(near(skin.transform(m,b,a.bindBones[b][k]),live[b][k]),'Exact bone endpoint');mapped++;}
    for(const v of verts){const q=skin.cpuSkin(m,v);assert(q.every(Number.isFinite));if(v[9]>.0&&v[10]>.0&&v[7]!==v[8]&&!near(q,skin.transform(m,v[7],v.slice(0,3))))nonrigid++;}
    for(const group of seam.values())if(group.length>1){const p=skin.cpuSkin(m,group[0]);for(const v of group)assert(near(p,skin.cpuSkin(m,v)),'Material seam stays joined while posing');}
    const receipt=Array.from(m),replay=resident.buildInto(skinFrame,...args,skin);
    assert.deepEqual(receipt,Array.from(replay.skin.matrices),'Deterministic replay skin');
   }else assert.deepEqual(old.counts,newer.counts);
   assert.equal(original,JSON.stringify([Array.from(xy),Array.from(loc),Array.from(contact.kind),Array.from(contact.weight),action]));unchangedInputs++;
   rigidBytes+=Array.from(old.counts).reduce((s,c)=>s+c*resident.stride*4,0);
   skinnedBytes+=Array.from(newer.counts).reduce((s,c)=>s+c*resident.stride*4,0)+(newer.skin?newer.skin.matrices.byteLength+newer.skin.anchor.byteLength+60:0);
   samples.push(args);
  }
 }
}
assert(skinDrawn>0&&nonrigid>0);
console.log({uniqueVertices:N,triangles:a.indices.length/3,staticBytes:a.vertices.byteLength+a.indices.byteLength,weightedVertices:weighted,nonrigidVertexSamples:nonrigid,connectedBodyNodes:visited.size,matchedFrames:samples.length,skinDrawn,mappedJointEndpoints:mapped,unchangedInputs,rigidBytes,skinnedBytes});
const results={rigid:[],skin:[]};
for(let j=0;j<8;j++)for(const name of j%2?['skin','rigid']:['rigid','skin'])for(const args of samples){
 const t=performance.now();if(name==='rigid')resident.buildInto(rigid,...args);else resident.buildInto(skinFrame,...args,skin);results[name].push(performance.now()-t);
}
for(const [k,v] of Object.entries(results)){v.sort((a,b)=>a-b);console.log(k,{n:v.length,p50:v[Math.floor(v.length*.5)],p95:v[Math.floor(v.length*.95)]});}
