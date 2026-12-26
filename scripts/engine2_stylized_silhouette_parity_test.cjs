'use strict';
const assert=require('node:assert/strict'),path=require('path'),{performance}=require('node:perf_hooks');
const timeline=require('../engine/engine2-timeline'),worker=require('../engine/simulation-worker'),motion=require('../engine/engine2-motion'),scene=require('../engine/engine2-scene'),model=require('../engine/engine2-players3d'),skin=require('../engine/engine2-skinned-quarterback'),team=require('../engine/engine2-skinned-team'),resident=require('../engine/engine2-resident-mesh');
const baseline=process.argv[2];if(!baseline)throw Error('Pass exact V154 checkout for audit');
const load=n=>require(path.join(baseline,'engine',n)),oskin=load('engine2-skinned-quarterback'),oteam=load('engine2-skinned-team'),old=load('engine2-resident-mesh');
const jobs=[...[-1,0,1].map(i=>[timeline.demoInput(i),{kind:'render-pass-timeline',receiver:1,type:'bullet',releaseTick:105}]),...['INSIDE ZONE','OUTSIDE ZONE','POWER','COUNTER'].flatMap(name=>[-1,1].map(d=>[timeline.demoRunInput(name,d,443011),{kind:'render-run-timeline'}]))];
const palette=[[221,232,239],[229,239,252],[76,119,144],[62,96,120],[224,173,138]],project=(x,z,w,h,c)=>{const u=(c.top-z)/c.depth,den=1-.32*Math.max(-.5,Math.min(1.15,u)),v=.68*u/den;return {x:w/2+x*((w-4)/(160/3))*(.83+.17*v),y:h*v,scale:.70/den}};
const f0=old.createFrame(),f1=resident.createFrame(),samples=[];let rows=0,actors=0,handPoints=0,changedArms=0,frames=0;
const armBones=new Set([6,7,8,12,13,14]);
for(const [j,a] of team.createFrame(skin,model).assets.entries()){
 const b=oteam.createFrame(oskin,model).assets[j];assert.deepEqual(a.bindBones,b.bindBones);assert.deepEqual(a.armCalibration,b.armCalibration);assert.notDeepEqual(a.vertices,b.vertices);assert.deepEqual(a.indices,b.indices);assert.equal(a.vertices.length,b.vertices.length);let modified=0;for(let i=0;i<a.vertices.length;i+=skin.stride){for(const j of [6,7,8,9,10])assert.equal(a.vertices[i+j],b.vertices[i+j]);if([0,1,2].some(j=>a.vertices[i+j]!==b.vertices[i+j]))modified++;if(a.vertices[i+6]===6||a.vertices[i+6]===11||a.vertices[i+7]===5||a.vertices[i+7]===11)assert.deepEqual(a.vertices.slice(i,i+3),b.vertices.slice(i,i+3));}assert(modified>0);console.log('same-weight changed position count',a.variant,modified);
 const profile=x=>{const v=Array.from({length:x.vertices.length/skin.stride},(_,i)=>x.vertices.slice(i*skin.stride,(i+1)*skin.stride)),span=(v,c)=>Math.max(...v.map(p=>p[c]))-Math.min(...v.map(p=>p[c])),shell=v.filter(p=>p[7]===2&&p[9]===1&&p[6]===1),pads=v.filter(p=>p[6]===7||p[6]===15);return {verts:v.length,tris:x.indices.length/3,helmetWidth:span(shell,0),padWidth:span(pads,0),padDepth:span(pads,2),helmetDepth:span(shell,2),minY:Math.min(...v.map(p=>p[1]))};};
 console.log(a.variant,{old:profile(b),new:profile(a)});
}
for(const [input,job] of jobs){
 const raw=worker.calculateSimulation(input,job),clip=raw.version===3?timeline.createRunTimeline(raw):timeline.createPlayTimeline(raw),track=motion.buildMotionTrack(clip),entities=clip.entities.map(e=>({...e,palette}));
 for(const f of [0,.18,.38,.58,.78,1]){
  const xy=clip.createPose(),loc=track.createPose(),contact=scene.createRunPose(),at=clip.limit*f;clip.sampleInto(at,xy);track.sampleInto(at,loc);scene.sampleRunPose(clip,at,xy,contact);
  const action=model.ballPose(clip,at),data={timeline:{entities},xy,motion:loc,contact,action},before=JSON.stringify([Array.from(xy),Array.from(loc),Array.from(contact.kind),Array.from(contact.weight),action]);
  for(const mode of ['wide','detail']){
   const args=[data,model,384,400,scene.cameraFor(mode,xy[1],clip.spot),project],a=old.buildInto(f0,...args,oskin,oteam),b=resident.buildInto(f1,...args,skin,team),x=a.teamSkin,y=b.teamSkin;
   assert.deepEqual(a.silhouettes,b.silhouettes);assert.deepEqual(x.actors,y.actors);assert.deepEqual(x.counts,y.counts);assert.deepEqual(x.streams,y.streams);
   for(let i=0;i<22;i++){const group=x.actors[i];if(group<0)continue;actors++;
    for(let j=0;j<15;j++){const k=(i*15+j)*12;assert.deepEqual(x.matrixTexture.slice(k,k+12),y.matrixTexture.slice(k,k+12));rows+=3;}
    for(const j of [8,14]){const p=x.assets[group].bindBones[j][1],oldHand=oteam.readAffine(x.matrixTexture,i,j,p),newHand=team.readAffine(y.matrixTexture,i,j,p);assert(oldHand.every((v,k)=>Math.abs(v-newHand[k])<5e-5));handPoints++;}
   }
   assert.equal(before,JSON.stringify([Array.from(xy),Array.from(loc),Array.from(contact.kind),Array.from(contact.weight),action]));samples.push(args);frames++;
  }
 }
}
console.log({frames,actors,allAffineRowsExact:rows,exactHandEndpoints:handPoints,changedArmBoneMatrices:changedArms,bindSkeletonExact:true});
