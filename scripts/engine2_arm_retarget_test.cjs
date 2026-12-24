'use strict';
const assert=require('node:assert/strict'),crypto=require('crypto');
const timeline=require('../engine/engine2-timeline'),worker=require('../engine/simulation-worker'),motion=require('../engine/engine2-motion'),scene=require('../engine/engine2-scene'),model=require('../engine/engine2-players3d'),skin=require('../engine/engine2-skinned-quarterback');
const jobs=[...[-1,0,1].map(i=>[timeline.demoInput(i),{kind:'render-pass-timeline',receiver:1,type:'bullet',releaseTick:105}]),...['INSIDE ZONE','OUTSIDE ZONE','POWER','COUNTER'].flatMap(name=>[-1,1].map(d=>[timeline.demoRunInput(name,d,443011),{kind:'render-run-timeline'}]))];
const len=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i])),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),sub=(a,b)=>a.map((x,i)=>x-b[i]),mix=(a,b,u)=>a.map((x,i)=>x+(b[i]-x)*u);
const records={qb:[],skill:[],line:[]};let count=0,exact=0,jumpOld=[],jumpNew=[],insideOld=0,insideNew=0,maxInside=0,longReach=0,minElbowY=Infinity,axisFlipOld=0,axisFlipNew=0,segmentInsideOld=0,segmentInsideNew=0;
function linePose(r){
 const bent=.16*(1-r.stride)*(1-r.braced)*(1-r.down)*(1-r.stagger);
 r.pelvis[1]-=bent;r.torso[1]-=bent*.9;r.torso[2]+=bent*.7;r.head[1]-=bent*.9;r.head[2]+=bent*.85;
 for(const l of r.limbs){l.hip[1]-=bent;l.knee[1]-=bent*.4;l.knee[2]+=bent*.65;l.shoulder[1]-=bent*.9;l.shoulder[2]+=bent*.7;l.elbow[1]-=bent*.65;l.elbow[2]+=bent;l.hand[1]-=bent*.30;l.hand[2]+=bent*1.25;}
}
// Conservative torso-interior proxy for elbow centers only. Not collision
// detection: doesn't count pad overlap, hand intentionally tucked at chest.
function inside(r,e){
 const v=(e[1]-r.pelvis[1])/(r.torso[1]-r.pelvis[1]||.001);
 if(v<0||v>1)return false;
 return (e[0]/((.16+.09*v)*r.width))**2+((e[2]-v*r.torso[2])/(.105+.03*v))**2<1;
}
function axis(l){return [len(l.shoulder,l.elbow)>1e-6&&Math.abs(l.elbow[0]-l.shoulder[0])/len(l.shoulder,l.elbow)>.86,len(l.elbow,l.hand)>1e-6&&Math.abs(l.hand[0]-l.elbow[0])/len(l.elbow,l.hand)>.86];}
for(const [input,job] of jobs){
 const raw=worker.calculateSimulation(input,job),clip=raw.version===3?timeline.createRunTimeline(raw):timeline.createPlayTimeline(raw),track=motion.buildMotionTrack(clip);
 let oldPrev=[],newPrev=[];
 for(let k=0;k<=Math.ceil(clip.limit*60);k++){
  const xy=clip.createPose(),loc=track.createPose(),contact=scene.createRunPose(),at=Math.min(clip.limit,k/60);clip.sampleInto(at,xy);track.sampleInto(at,loc);scene.sampleRunPose(clip,at,xy,contact);
  const action=model.ballPose(clip,at);
  for(let i=0;i<22;i++){
   const e=clip.entities[i],r=model.rig(e,xy,loc,contact,i,action,true,true),g=e.id==='QB'?'qb':e.role==='OL'||e.role==='RUSH'?'line':'skill';if(g==='line')linePose(r);
   const original=structuredClone(r),now=skin.retargetArms(r,e);assert.deepEqual(skin.retargetArms(structuredClone(original),e),now,'deterministic pose');
   const restored=structuredClone(now);restored.limbs.forEach((l,j)=>l.elbow=original.limbs[j].elbow);assert.deepEqual(restored,original,'non-elbow anchors changed');exact++;
   for(let j=0;j<2;j++){
    const a=original.limbs[j],b=now.limbs[j],upper=len(b.shoulder,b.elbow),lower=len(b.elbow,b.hand),reach=len(b.shoulder,b.hand),flex=Math.PI-Math.acos(Math.max(-1,Math.min(1,dot(sub(b.shoulder,b.elbow),sub(b.hand,b.elbow))/(upper*lower)))) ,idx=i*2+j;
    assert(b.elbow.every(Number.isFinite));assert(upper>=.001&&lower>=.001);
    assert(Math.abs(upper+lower-Math.max(reach+.0001,Math.min(skin.armLength(now,e),reach/.3090169944)))<1e-5);
    minElbowY=Math.min(minElbowY,b.elbow[1]);longReach+=+(reach>skin.armLength(now,e));
    assert(flex<145*Math.PI/180+1e-4);
    insideOld+=+inside(original,a.elbow);insideNew+=+inside(now,b.elbow);
    for(const u of [.25,.50,.75]){
     segmentInsideOld+=+inside(original,mix(a.shoulder,a.elbow,u))+ +inside(original,mix(a.elbow,a.hand,u));
     segmentInsideNew+=+inside(now,mix(b.shoulder,b.elbow,u))+ +inside(now,mix(b.elbow,b.hand,u));
    }maxInside=Math.max(maxInside,+inside(now,b.elbow));
    if(oldPrev[idx]){jumpOld.push(len(a.elbow,oldPrev[idx].elbow));jumpNew.push(len(b.elbow,newPrev[idx].elbow));axisFlipOld+=axis(a).filter((x,k)=>x!==axis(oldPrev[idx])[k]).length;axisFlipNew+=axis(b).filter((x,k)=>x!==axis(newPrev[idx])[k]).length;}
    oldPrev[idx]=a;newPrev[idx]=b;count++;
    records[g].push([len(a.shoulder,a.elbow)+len(a.elbow,a.hand),upper+lower,flex*180/Math.PI,len(a.elbow,b.elbow)]);
   }
  }
 }
}
const pct=(v)=>{v.sort((a,b)=>a-b);return [v[0],v[Math.floor(v.length*.5)],v[Math.floor(v.length*.95)],v.at(-1)];};
for(const [g,rows] of Object.entries(records)){console.log(g,{n:rows.length,oldArm:pct(rows.map(x=>x[0])),newArm:pct(rows.map(x=>x[1])),flex:pct(rows.map(x=>x[2])),elbowDisplacement:pct(rows.map(x=>x[3]))});}
assert.equal(insideNew,0,"retarget elbow enters torso core");assert(segmentInsideNew<=segmentInsideOld,"retarget worsens sampled segment penetration");assert(minElbowY>=0,"retarget elbow enters ground");
console.log({count,exact,longReach,minElbowY,insideOld,insideNew,jumpOld:pct(jumpOld),jumpNew:pct(jumpNew),axisFlipOld,axisFlipNew,segmentInsideOld,segmentInsideNew,maxInside});
