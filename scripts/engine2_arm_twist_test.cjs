'use strict';
const assert=require('node:assert/strict'),path=require('path');
const timeline=require('../engine/engine2-timeline'),worker=require('../engine/simulation-worker'),motion=require('../engine/engine2-motion'),scene=require('../engine/engine2-scene'),model=require('../engine/engine2-players3d'),skin=require('../engine/engine2-skinned-quarterback'),team=require('../engine/engine2-skinned-team');
const baseline=process.argv[2];if(!baseline)throw Error('Pass exact V81 checkout for audit');
const oskin=require(path.join(baseline,'engine','engine2-skinned-quarterback'));
const sub=(a,b)=>a.map((v,i)=>v-b[i]),add=(a,b)=>a.map((v,i)=>v+b[i]),mul=(a,k)=>a.map(v=>v*k),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],norm=a=>Math.hypot(...a),dist=(a,b)=>norm(sub(a,b)),cl=(x,a,b)=>Math.max(a,Math.min(b,x));
const arm=[6,7,8,12,13,14];
const jobs=[...[-1,0,1].map(i=>[timeline.demoInput(i),{kind:'render-pass-timeline',receiver:1,type:'bullet',releaseTick:105}]),...['INSIDE ZONE','OUTSIDE ZONE','POWER','COUNTER'].flatMap(name=>[-1,1].map(d=>[timeline.demoRunInput(name,d,443011),{kind:'render-run-timeline'}]))];
const assets=team.createFrame(skin,model).assets, oldAssets=assets.map(a=>oskin.asset(model,a.variant,a.lod));
const samples=assets.map(a=>Array.from({length:a.vertices.length/skin.stride},(_,i)=>a.vertices.slice(i*skin.stride,(i+1)*skin.stride)).filter(v=>arm.includes(v[7])||arm.includes(v[8])).filter((v,j)=>j%3===0));
const seams=assets.map(a=>{const groups=new Map();for(let i=0;i<a.vertices.length;i+=skin.stride){let v=a.vertices.slice(i,i+skin.stride);if(!(arm.includes(v[7])||arm.includes(v[8])))continue;const key=[...v.slice(0,3),...v.slice(7)].join(',');let g=groups.get(key);if(!g)groups.set(key,g=[]);g.push(v);}return [...groups.values()].filter(g=>g.length>1);});
function linePose(r){
 const b=.16*(1-r.stride)*(1-r.braced)*(1-r.down)*(1-r.stagger);
 r.pelvis[1]-=b;r.torso[1]-=b*.9;r.torso[2]+=b*.7;r.head[1]-=b*.9;r.head[2]+=b*.85;
 for(const l of r.limbs){l.hip[1]-=b;l.knee[1]-=b*.4;l.knee[2]+=b*.65;l.shoulder[1]-=b*.9;l.shoulder[2]+=b*.7;l.elbow[1]-=b*.65;l.elbow[2]+=b;l.hand[1]-=b*.30;l.hand[2]+=b*1.25;}
}
// Measure roll after parallel-transporting the previous basis with the
// shortest swing between successive bone axes. No coordinate-frame tricks.
function twist(a,b){
 const c=cl(dot(a.y,b.y),-1,1);if(c<-.999999)return null;
 const k=cross(a.y,b.y),p=add(add(a.x,cross(k,a.x)),mul(cross(k,cross(k,a.x)),1/(1+c)));
 return Math.acos(cl(dot(p,b.x)/(norm(p)||1),-1,1))*180/Math.PI;
}
function inside(r,p){
 const v=(p[1]-r.pelvis[1])/(r.torso[1]-r.pelvis[1]||.001);if(v<0||v>1)return false;
 return (p[0]/((.16+.09*v)*r.width))**2+((p[2]-v*r.torso[2])/(.105+.03*v))**2<1;
}
let twistOld=[],twistNew=[],thresholdOld=[],thresholdNew=[],axisEvents=0,poseCount=0,boneCount=0,degenerate=0,antipodal=0,seamSamples=0,maxSeamGap=0,clearSamples=0,insideOld=0,insideNew=0,belowOld=0,belowNew=0,maxDelta=0;
for(const [input,job] of jobs){
 const raw=worker.calculateSimulation(input,job),clip=raw.version===3?timeline.createRunTimeline(raw):timeline.createPlayTimeline(raw),track=motion.buildMotionTrack(clip),oldPrev=[],newPrev=[];
 for(let k=0;k<=Math.ceil(clip.limit*60);k++){
  const xy=clip.createPose(),loc=track.createPose(),contact=scene.createRunPose(),at=Math.min(clip.limit,k/60);clip.sampleInto(at,xy);track.sampleInto(at,loc);scene.sampleRunPose(clip,at,xy,contact);const action=model.ballPose(clip,at);
  for(let i=0;i<22;i++){
   const e=clip.entities[i],r=model.rig(e,xy,loc,contact,i,action,true,true),g=team.variantFor(e,i);if(g===2)linePose(r);skin.retargetArms(r,e);poseCount++;
   const live=skin.bones(r),a=assets[g],planes=r.limbs.map((l,j)=>{const area=norm(cross(sub(l.elbow,l.shoulder),sub(l.hand,l.elbow)));degenerate+=+(area<=1e-8);return skin.armPlane(l,j===0?-1:1);});
   for(const j of arm){
    const b0=skin.basis(...live[j]),b1=skin.stableArmBasis(...live[j],planes[j<9?0:1],a.armCalibration[j],skin.basis(...a.bindBones[j])),idx=i*15+j;boneCount++;
    assert(b1.x.every(Number.isFinite)&&Math.abs(norm(b1.x)-1)<1e-6&&Math.abs(dot(b1.x,b1.y))<1e-6&&dist(b0.y,b1.y)<1e-8&&b0.length===b1.length);
    if(oldPrev[idx]){const t0=twist(oldPrev[idx],b0),t1=twist(newPrev[idx],b1);if(t0===null||t1===null)antipodal++;else{twistOld.push(t0);twistNew.push(t1);if((Math.abs(oldPrev[idx].y[0])>.86)!==(Math.abs(b0.y[0])>.86)){axisEvents++;thresholdOld.push(t0);thresholdNew.push(t1);}}}
    oldPrev[idx]=b0;newPrev[idx]=b1;
   }
   if(k%8===0){
    const m0=oskin.fillPose(oskin.makePose(),oldAssets[g],r,xy[i*2],xy[i*2+1]).matrices,m1=skin.fillPose(skin.makePose(),a,r,xy[i*2],xy[i*2+1]).matrices;
    for(const v of samples[g]){
     const p0=oskin.cpuSkin(m0,v),p1=skin.cpuSkin(m1,v);assert(p1.every(Number.isFinite));maxDelta=Math.max(maxDelta,dist(p0,p1));
     // Bare forearm/glove vertices only; attached shoulder pads legitimately
     // overlap the torso. Interior torso proxy is not full mesh collisions.
     if([4,6,10].includes(v[6])){clearSamples++;insideOld+=+inside(r,p0);insideNew+=+inside(r,p1);belowOld+=+(p0[1]<0);belowNew+=+(p1[1]<0);}
    }
    for(const grp of seams[g]){const p=skin.cpuSkin(m1,grp[0]);for(const v of grp.slice(1)){const gap=dist(p,skin.cpuSkin(m1,v));maxSeamGap=Math.max(maxSeamGap,gap);seamSamples++;assert(gap<1e-7);}}
   }
  }
 }
}
function stats(v){v.sort((a,b)=>a-b);return {n:v.length,p50:v[Math.floor(v.length*.5)],p95:v[Math.floor(v.length*.95)],p99:v[Math.floor(v.length*.99)],max:v.at(-1),gt15:v.filter(x=>x>15).length,gt45:v.filter(x=>x>45).length};}
const oldStats=stats(twistOld),newStats=stats(twistNew),oldThreshold=stats(thresholdOld),newThreshold=stats(thresholdNew);
assert(newStats.p95<oldStats.p95&&newStats.p99<oldStats.p99&&newStats.max<oldStats.max&&newStats.gt45<oldStats.gt45,'roll continuity regression');
assert(newThreshold.max<oldThreshold.max&&insideNew<=insideOld&&belowNew<=belowOld,'axis boundary or sampled clearance regression');
console.log({poseCount,boneCount,degenerate,antipodal,axisEvents,twistOld:oldStats,twistNew:newStats,thresholdOld:oldThreshold,thresholdNew:newThreshold,seamSamples,maxSeamGap,clearSamples,insideOld,insideNew,belowOld,belowNew,maxDelta});
