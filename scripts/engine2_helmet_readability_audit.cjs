'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),T=require('../engine/engine2-timeline'),W=require('../engine/simulation-worker'),motion=require('../engine/engine2-motion'),scene=require('../engine/engine2-scene'),M=require('../engine/engine2-players3d'),S=require('../engine/engine2-skinned-quarterback'),Team=require('../engine/engine2-skinned-team'),R=require('../engine/engine2-resident-mesh');
const base=process.argv[2];if(!base)throw Error('Pass matching baseline');const oldS=require(path.join(base,'engine/engine2-skinned-quarterback'));
const assets=[Team.createFrame(oldS,M).assets,Team.createFrame(S,M).assets];
const split=a=>Array.from({length:a.vertices.length/S.stride},(_,i)=>a.vertices.slice(i*S.stride,(i+1)*S.stride));
const head=v=>v[7]===2&&v[9]===1&&[1,4,5,9,12].includes(v[6]);
const glove=(v,j)=>v[6]===10&&[7+6*j,8+6*j].includes(v[7]);
const sets=assets.map(xs=>xs.map(a=>{const v=split(a),tri=[];for(let i=0;i<a.indices.length;i+=3)tri.push([v[a.indices[i]],v[a.indices[i+1]],v[a.indices[i+2]]]);return {head:v.filter(head),glove:[v.filter(v=>glove(v,0)),v.filter(v=>glove(v,1))],headTri:tri.filter(a=>a.every(head)),gloveTri:[0,1].map(j=>tri.filter(a=>a.every(v=>glove(v,j))))};}));
function bounds(pts){return [0,1,2].map(j=>[Math.min(...pts.map(v=>v[j])),Math.max(...pts.map(v=>v[j]))]);}
function overlap(a,b){const d=a.map((v,j)=>Math.min(v[1],b[j][1])-Math.max(v[0],b[j][0]));return d.every(v=>v>0)?Math.min(...d):0;}
const trans=(tex,i,v)=>{let a=Team.readAffine(tex,i,v[7],v.slice(0,3)),b=Team.readAffine(tex,i,v[8],v.slice(0,3));return a.map((x,j)=>x*v[9]+b[j]*v[10]);};

const sub=(a,b)=>a.map((x,i)=>x-b[i]),dot=(a,b)=>a.reduce((n,x,i)=>n+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function segTri(a,b,t){
 const d=sub(b,a),e1=sub(t[1],t[0]),e2=sub(t[2],t[0]),p=cross(d,e2),det=dot(e1,p);
 if(Math.abs(det)<1e-9)return false;
 const inv=1/det,v=sub(a,t[0]),u=dot(v,p)*inv;if(u<0||u>1)return false;
 const q=cross(v,e1),w=dot(d,q)*inv;if(w<0||u+w>1)return false;
 const x=dot(e2,q)*inv;return x>=0&&x<=1;
}
function triCross(a,b){for(let i=0;i<3;i++)if(segTri(a[i],a[(i+1)%3],b)||segTri(b[i],b[(i+1)%3],a))return true;return false;}
function crossingPairs(q,tex,i,j){const a=q.headTri.map(t=>t.map(v=>trans(tex,i,v))),b=q.gloveTri[j].map(t=>t.map(v=>trans(tex,i,v)));let n=0;for(const x of a)for(const y of b)if(overlap(bounds(x),bounds(y))>0&&triCross(x,y))n++;return n;}
for(let k=0;k<3;k++){
 const a=assets[0][k],b=assets[1][k];assert.deepEqual(a.indices,b.indices);assert.deepEqual(a.bindBones,b.bindBones);assert.equal(a.vertices.length,b.vertices.length);
 const aa=split(a),bb=split(b);
 for(let i=0;i<bb.length;i++){
  assert.deepEqual(aa[i].slice(6),bb[i].slice(6));const n=Math.hypot(...bb[i].slice(3,6));assert(Math.abs(n-1)<1e-5);
  if(bb[i][7]!==2&&bb[i][8]!==2&&![0,7,8,15].includes(bb[i][6]))assert.deepEqual(aa[i],bb[i]);
 }
}
const jobs=[...[-1,0,1].map(i=>[T.demoInput(i),{kind:'render-pass-timeline',receiver:1,type:'bullet',releaseTick:105}]),...['INSIDE ZONE','OUTSIDE ZONE','POWER','COUNTER'].flatMap(name=>[-1,1].map(d=>[T.demoRunInput(name,d,443011),{kind:'render-run-timeline'}]))];
const frame=R.createFrame(),project=(x,z,w,h,c)=>{const u=(c.top-z)/c.depth,den=1-.32*Math.max(-.5,Math.min(1.15,u)),v=.68*u/den;return {x:w/2+x*((w-4)/(160/3))*(.83+.17*v),y:h*v,scale:.70/den}};
let samples=0,sides=0,newOverlap=0,oldOverlap=0,newSevere=0,oldSevere=0,maxOld=0,maxNew=0,worst=null,newOnly=[],actualOld=0,actualNew=0,actualNewOnly=0,oldCrosses=0,newCrosses=0;
for(const [input,job] of jobs){const raw=W.calculateSimulation(input,job),clip=raw.version===3?T.createRunTimeline(raw):T.createPlayTimeline(raw),track=motion.buildMotionTrack(clip),entities=clip.entities.map(e=>({...e,palette:[[221,232,239],[229,239,252],[76,119,144],[62,96,120],[224,173,138]]}));
 for(let k=0;k<=Math.floor(clip.limit*12);k++){
  const at=k/12,xy=clip.createPose(),loc=track.createPose(),contact=scene.createRunPose();clip.sampleInto(at,xy);track.sampleInto(at,loc);scene.sampleRunPose(clip,at,xy,contact);const action=M.ballPose(clip,at),data={timeline:{entities},xy,motion:loc,contact,action},p=R.buildInto(frame,data,M,390,352,scene.cameraFor('wide',xy[1],clip.spot),project,S,Team).teamSkin;
  for(let i=0;i<22;i++){const g=p.actors[i];if(g<0)continue;samples++;
   const A=sets.map(q=>({h:bounds(q[g].head.map(v=>trans(p.matrixTexture,i,v))),g:q[g].glove.map(a=>bounds(a.map(v=>trans(p.matrixTexture,i,v))))}));
   for(let j=0;j<2;j++){sides++;const old=overlap(A[0].h,A[0].g[j]),z=overlap(A[1].h,A[1].g[j]);oldOverlap+=+(old>0);newOverlap+=+(z>0);oldSevere+=+(old>.03);newSevere+=+(z>.03);maxOld=Math.max(maxOld,old);if(z>maxNew){maxNew=z;worst={job:job.kind,actor:i,at,old,z};}if(z>.03&&old<=.03)newOnly.push({job:job.kind,actor:i,at,old,z});if(old>0||z>0){const c=old>0?crossingPairs(sets[0][g],p.matrixTexture,i,j):0,d=z>0?crossingPairs(sets[1][g],p.matrixTexture,i,j):0;actualOld+=+(c>0);actualNew+=+(d>0);actualNewOnly+=+(d>0&&c===0);oldCrosses+=c;newCrosses+=d;}}
  }
 }
}
assert.equal(actualNewOnly,0,'no newly intersecting rendered glove/helmet sample');assert.equal(actualNew,actualOld);assert.equal(newCrosses,oldCrosses);assert(maxNew<=maxOld+1e-8);
console.log(JSON.stringify({samples,sides,oldOverlap,newOverlap,oldSevere,newSevere,maxOld,maxNew,worst,actualOld,actualNew,actualNewOnly,oldCrosses,newCrosses,newOnly:newOnly.slice(0,12),newOnlyCount:newOnly.length},null,2));
