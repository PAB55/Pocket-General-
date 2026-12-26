'use strict';
const assert=require('node:assert/strict'),crypto=require('node:crypto'),{performance}=require('node:perf_hooks');
const timeline=require('../engine/engine2-timeline'),worker=require('../engine/simulation-worker'),motion=require('../engine/engine2-motion'),scene=require('../engine/engine2-scene'),model=require('../engine/engine2-players3d'),resident=require('../engine/engine2-resident-mesh'),skin=require('../engine/engine2-skinned-quarterback'),team=require('../engine/engine2-skinned-team');
const assets=team.createFrame(skin,model).assets,eps=4e-5,key=p=>Array.from(p).map(x=>Math.round(x*1e5)).join(',');
const near=(p,q)=>p.every((v,i)=>Math.abs(v-q[i])<eps);
const combine=(a,b,w0,w1)=>a.map((x,i)=>x*w0+b[i]*w1);
const receipts=[];
for(const a of assets){
 const N=a.vertices.length/skin.stride,verts=Array.from({length:N},(_,i)=>a.vertices.slice(i*skin.stride,(i+1)*skin.stride)),graph=new Map(),material=new Map();
 assert(a.indices.every(i=>i<N));let weighted=0;
 for(const v of verts){assert(v.every(Number.isFinite));assert(v[7]>=0&&v[7]<15&&v[8]>=0&&v[8]<15&&Math.abs(v[9]+v[10]-1)<1e-6);weighted+=+(v[7]!==v[8]&&v[9]>0&&v[10]>0);}
 const bind=skin.fillPose(skin.makePose(),a,a.bind,0,0);for(const v of verts)assert(near(skin.cpuSkin(bind.matrices,v),v.slice(0,3)));
 for(let i=0;i<a.indices.length;i+=3){const points=[verts[a.indices[i]],verts[a.indices[i+1]],verts[a.indices[i+2]]],keys=points.map(v=>key(v.slice(0,3)));for(let j=0;j<3;j++){const k=keys[j];if(!graph.has(k))graph.set(k,new Set());for(const q of keys)graph.get(k).add(q);if(!material.has(k))material.set(k,new Set());material.get(k).add(points[j][6]);}}
 const origin=key(a.marks.find(m=>m.kind==='joinedPants').center[0]),queue=[origin],visited=new Set(queue);
 while(queue.length)for(const v of graph.get(queue.pop())||[])if(!visited.has(v)){visited.add(v);queue.push(v);}
 for(const m of a.marks.filter(m=>m.kind==='weightedKnee'))assert(visited.has(key(m.point)),a.variant+' disconnected knee');
 assert([...visited].some(k=>material.get(k).has(0))&&[...visited].some(k=>material.get(k).has(3)));assert(weighted>0);
 receipts.push({role:a.variant,lod:a.lod,vertices:N,triangles:a.indices.length/3,staticBytes:a.vertices.byteLength+a.indices.byteLength,weighted,connectedBodyNodes:visited.size,bindWidth:a.bind.width,verts});
}
// The art is intentionally new; all original bind joint anchors stay exact.
const bindHashes=['34aefc40f9dc307ea79b0dca1aebd4f8b72a80587759884f99826da4f26484bb','34aefc40f9dc307ea79b0dca1aebd4f8b72a80587759884f99826da4f26484bb','8f0b964db96d4a121244d9b2a28f978b1631cbcb2985f1b68f0c1e6392670163'];
for(const [j,a] of assets.entries()){
 const slots=new Set();for(const i of a.indices)slots.add(a.vertices[i*skin.stride+6]);
 assert.equal(crypto.createHash('sha256').update(JSON.stringify(a.bindBones)).digest('hex'),bindHashes[j],'V142 bind skeleton unchanged');
 assert.deepEqual([...slots].sort((a,b)=>a-b),[0,1,3,4,5,6,7,8,9,10,11,12,13,14,15]);
}
assert.deepEqual(assets.map(a=>a.indices.length/3),[936,488,488]);
assert(assets[2].bind.width>assets[1].bind.width);
for(const missing of ['float','vertexTextures','textureSize'])assert.equal(team.createDrawer({getExtension:n=>missing==='float'&&n==='OES_texture_float'?null:{},getParameter:n=>n===1?missing==='vertexTextures'?0:8:n===2?missing==='textureSize'?32:1024:8,MAX_VERTEX_TEXTURE_IMAGE_UNITS:1,MAX_TEXTURE_SIZE:2,MAX_VERTEX_ATTRIBS:3},skin,model),null);
const colors=[[[221,232,239],[229,239,252],[76,119,144],[62,96,120],[224,173,138]],[[194,51,65],[112,28,51],[248,178,183],[76,32,49],[185,126,102]]];
const jobs=[...[-1,0,1].map(i=>[timeline.demoInput(i),{kind:'render-pass-timeline',receiver:1,type:'bullet',releaseTick:105}]),...['INSIDE ZONE','OUTSIDE ZONE','POWER','COUNTER'].flatMap(name=>[-1,1].map(d=>[timeline.demoRunInput(name,d,443011),{kind:'render-run-timeline'}]))];
const project=(x,z,w,h,c)=>{const u=(c.top-z)/c.depth,den=1-.32*Math.max(-.5,Math.min(1.15,u)),v=.68*u/den;return {x:w/2+x*((w-4)/(160/3))*(.83+.17*v),y:h*v,scale:.70/den}};
const rigid=resident.createFrame(),full=resident.createFrame(),scratch=skin.makePose(),samples=[];
let shoeTests=0,lowestShoe=Infinity,actorFrames=0,endpointMaps=0,weightedSamples=0,rigidBytes=0,teamBytes=0,rigidTris=0,teamTris=0,unchanged=0;
function expectedRig(d,i){
 const e=d.timeline.entities[i],r=model.rig(e,d.xy,d.motion,d.contact,i,d.action,true,true);
 if(e.role==='OL'||e.role==='RUSH'){
  const bent=.16*(1-r.stride)*(1-r.braced)*(1-r.down)*(1-r.stagger),reach=bent;
  r.pelvis[1]-=bent;r.torso[1]-=bent*.90;r.torso[2]+=reach*.7;r.head[1]-=bent*.90;r.head[2]+=reach*.85;
  for(const l of r.limbs){l.hip[1]-=bent;l.knee[1]-=bent*.4;l.knee[2]+=reach*.65;l.shoulder[1]-=bent*.9;l.shoulder[2]+=reach*.7;l.elbow[1]-=bent*.65;l.elbow[2]+=reach;l.hand[1]-=bent*.30;l.hand[2]+=reach*1.25;}
 }
 return skin.retargetArms(r,e);
}
for(const [input,job] of jobs){
 const raw=worker.calculateSimulation(input,job),clip=raw.version===3?timeline.createRunTimeline(raw):timeline.createPlayTimeline(raw),track=motion.buildMotionTrack(clip),entities=clip.entities.map(e=>({...e,palette:colors[e.team==='defense'?1:0]}));
 for(const f of [0,.18,.38,.58,.78,1]){
  const xy=clip.createPose(),loc=track.createPose(),contact=scene.createRunPose(),at=clip.limit*f;clip.sampleInto(at,xy);track.sampleInto(at,loc);scene.sampleRunPose(clip,at,xy,contact);
  const action=model.ballPose(clip,at);action.showBall=false;
  const data={timeline:{entities},xy,motion:loc,contact,action},original=JSON.stringify([Array.from(xy),Array.from(loc),Array.from(contact.kind),Array.from(contact.weight),action]);
  for(const mode of ['wide','detail']){
   const cam=scene.cameraFor(mode,xy[1],clip.spot),args=[data,model,384,400,cam,project];
   const old=resident.buildInto(rigid,...args),now=resident.buildInto(full,...args,skin,team),frame=now.teamSkin;
   assert.deepEqual(old.silhouettes,now.silhouettes);assert.equal(now.counts.reduce((s,c)=>s+c,0),0);assert(!now.skin);assert(frame.matrixTexture.every(Number.isFinite));assert.equal(frame.counts.reduce((s,c)=>s+c,0),now.silhouettes.length);
   const seenGroups=[0,0,0];
   for(let i=0;i<22;i++){
    const group=frame.actors[i];if(group<0)continue;
    assert.equal(group,team.variantFor(entities[i],i));actorFrames++;
    const a=assets[group],r=expectedRig(data,i),target=skin.bones(r),p=skin.fillPose(scratch,a,r,xy[i*2],xy[i*2+1]);
    for(const v of receipts[group].verts.filter(v=>(v[7]===5||v[7]===11)&&v[9]===1&&(v[6]===6||v[6]===11))){
     const q=skin.cpuSkin(p.matrices,v);lowestShoe=Math.min(lowestShoe,q[1]);shoeTests++;assert(q[1]>=-1e-5,'Cleat penetrates ground');
    }
    const stream=frame.streams[group],j=seenGroups[group]++*team.instanceStride;assert.deepEqual(Array.from(stream.subarray(j,j+4)),Array.from(p.anchor));
    assert.equal(stream[j+4],i*15);assert.equal(stream[j+5],entities[i].team==='defense'?1:0);
    for(let b=0;b<15;b++)for(let k=0;k<2;k++){assert(near(team.readAffine(frame.matrixTexture,i,b,a.bindBones[b][k]),target[b][k]),'Affine palette endpoint mismatch');endpointMaps++;}
    // Sample weighted seam deformation using exact shader row dispatch.
    for(const v of receipts[group].verts.filter(v=>v[9]>0&&v[10]>0&&v[7]!==v[8]).filter((_,i)=>i%11===0)){
     const q=combine(team.readAffine(frame.matrixTexture,i,v[7],v.slice(0,3)),team.readAffine(frame.matrixTexture,i,v[8],v.slice(0,3)),v[9],v[10]);
     assert(near(q,skin.cpuSkin(p.matrices,v)),'Texture palette differs from uniform skin on weighted vertex');weightedSamples++;
    }
   }
   assert.deepEqual(seenGroups,Array.from(frame.counts));
   const saved=frame.matrixTexture.slice(),savedStreams=frame.streams.map((s,k)=>s.slice(0,frame.counts[k]*team.instanceStride)),again=resident.buildInto(full,...args,skin,team).teamSkin;
   assert.deepEqual(saved,again.matrixTexture);for(let k=0;k<3;k++)assert.deepEqual(savedStreams[k],again.streams[k].slice(0,again.counts[k]*team.instanceStride));
   assert.equal(original,JSON.stringify([Array.from(xy),Array.from(loc),Array.from(contact.kind),Array.from(contact.weight),action]));unchanged++;
   rigidBytes+=old.counts.reduce((s,c)=>s+c*resident.stride*4,0);teamBytes+=frame.matrixTexture.byteLength+frame.counts.reduce((s,c)=>s+c*team.instanceStride*4,0);
   rigidTris+=old.counts.reduce((s,c,k)=>s+c*resident.meshes[k].length/21,0);teamTris+=frame.counts.reduce((s,c,k)=>s+c*assets[k].indices.length/3,0);
   samples.push(args);
  }
 }
}
console.log({roles:receipts.map(({verts,...r})=>r),frames:samples.length,actorFrames,endpointMaps,weightedSamples,unchanged,rigidBytes,teamBytes,uploadReductionPercent:100*(1-teamBytes/rigidBytes),rigidTris,teamTris,dynamicPaletteBytes:full.teamSkin.matrixTexture.byteLength,exactV142BindSkeleton:true,shoeTests,lowestShoe});
const results={rigid:[],team:[]};
for(let j=0;j<6;j++)for(const k of j%2?['team','rigid']:['rigid','team'])for(const args of samples){const t=performance.now();if(k==='rigid')resident.buildInto(rigid,...args);else resident.buildInto(full,...args,skin,team);results[k].push(performance.now()-t);}
for(const [k,v] of Object.entries(results)){v.sort((a,b)=>a-b);console.log(k,{n:v.length,p50:v[Math.floor(v.length*.5)],p95:v[Math.floor(v.length*.95)]});}
