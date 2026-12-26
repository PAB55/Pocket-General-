'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),T=require('../engine/engine2-timeline'),W=require('../engine/simulation-worker'),G=require('../engine/tactical-locomotion'),F=require('../engine/engine2-ground-contacts'),B=require('../engine/engine2-live-preview'),M=require('../engine/engine2-players3d'),S=require('../engine/engine2-skinned-quarterback'),old=require(path.resolve(process.argv[2],'engine/engine2-players3d'));
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8'),cl=(x,a,b)=>Math.max(a,Math.min(b,x)),dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i])),meshSource=html.slice(html.indexOf('function meshPresentationAt('),html.indexOf('function eventPose(')),mesh=new Function('cl','dist',meshSource+'return meshPresentationAt')(cl,(a,b)=>Math.hypot(a.x-b.x,a.z-b.z));
const h=[{x:0,z:0},{x:.65,z:.1}];assert.equal(mesh(1,1,...h).qbOwns,false);assert(mesh(.999,1,...h).qbOwns);assert.equal(mesh(1,1,h[0],{x:3,z:3}),null);assert.equal(mesh(1,null,...h),null);assert.equal(mesh(1,1,...h,true),null);assert.equal(mesh(.79,1,...h),null);assert.equal(mesh(1.25,1,...h),null);
let clips=0,poses=0,changed=0,ballAnchors=0,protectedActors=0,oldWorst=0,newWorst=0,oldJumps=[],newJumps=[],qbAtMesh=[],rbAtStart=[],rbAtEnd=[];
const rig=(api,v,i)=>S.retargetArms(api.rig(v.timeline.entities[i],v.xy,v.motion,v.contact,i,v.action,true,true,F.horizontal),v.timeline.entities[i],i,v);
for(const call of ['INSIDE ZONE','OUTSIDE ZONE','POWER','COUNTER'])for(const dir of [-1,1])for(const seed of [1,7,12,83,443011,7192]){
 const clip=T.createRunTimeline(W.calculateSimulation(T.demoRunInput(call,dir,seed),{kind:'render-run-timeline'})),p=clip.play;
 if(p.mesh===null)continue;clips++;
 const a=clip.createPose(),read=t=>{clip.sampleInto(Math.min(t,clip.limit),a);return clip.entities.map((_,i)=>({x:a[i*2],z:a[i*2+1]}))},roles=clip.entities.map(e=>e.role==='QB'?'qb':e.role==='OL'?'ol':e.role==='RUSH'?'ru':e.role==='COVER'?'cv':'rx'),track=G.createTrack(roles,read,null,true),feet=F.create(roles,read,track),ordered=roles.map((r,i)=>({r,i})),order=[0,...['cv','ru','ol','rx'].flatMap(r=>ordered.filter(x=>x.r===r).map(x=>x.i))],roleIndex=i=>roles.slice(0,i).filter(r=>r===roles[i]).length,rb=order.indexOf(p.owner);
 const sample=t=>{const pts=read(t),m=track(t),f=feet(t),pose=i=>({pace:m[i].pace,run:Math.min(1,m[i].pace/8.5),heading:{x:m[i].x,z:m[i].z},plant:m[i].plant,cycle:m[i].travel*2*Math.PI/2.2,carry:i===0?t<p.mesh:i===p.owner&&t>=p.mesh,armGuard:0});const players=order.slice(1).map(i=>({p:pts[i],d:roles[i]==='cv'||roles[i]==='ru',l:roles[i]==='ol'||roles[i]==='ru',i:roles[i]==='rx'?roleIndex(i):-1,pose:pose(i)}));return B.frame(pts[0],pose(0),players,{offense:{},defense:{}},t,p.mesh,true,false,order.map(i=>({...m[i],footLock:f[i]})));};
 let prior=null;
 for(let k=-30;k<=36;k++){
  const t=p.mesh+k/120;if(t<0||t>clip.limit)continue;const v=sample(t),snap=structuredClone(v),r=[];
  for(let i=0;i<22;i++){
   const x=rig(old,v,i),y=rig(M,v,i);poses++;assert.deepEqual(rig(M,v,i),y);assert.deepEqual(y.ballPoint,x.ballPoint);if(y.ballPoint)ballAnchors++;
   assert.deepEqual(y.pelvis,x.pelvis);assert.deepEqual(y.torso,x.torso);assert.deepEqual(y.head,x.head);assert.equal(y.angle,x.angle);
   for(let j=0;j<2;j++)for(const key of ['hip','knee','foot','shoulder'])assert.deepEqual(y.limbs[j][key],x.limbs[j][key]);
   if(i!==0&&i!==rb||!v.action.exchange){assert.deepEqual(y,x);protectedActors++;}
   if(i===v.action.owner)assert.deepEqual(y.limbs[1].hand,x.limbs[1].hand);
   if(JSON.stringify(x)!==JSON.stringify(y))changed++;
   if(i===0||i===rb){for(let j=0;j<2;j++)assert(y.limbs[j].hand.every(Number.isFinite));r.push({i,x,y});}
  }
  assert.deepEqual(v,snap,'world/action/contacts unchanged');
  if(prior)for(let a=0;a<r.length;a++)for(let j=0;j<2;j++){
   const before=prior[a],next=r[a],o=dist(before.x.limbs[j].hand,next.x.limbs[j].hand),n=dist(before.y.limbs[j].hand,next.y.limbs[j].hand);oldJumps.push(o);newJumps.push(n);oldWorst=Math.max(oldWorst,o);newWorst=Math.max(newWorst,n);
   if(k===0&&next.i===0)qbAtMesh.push([o,n]);if(k===-23&&next.i===rb)rbAtStart.push([o,n]);if(k===30&&next.i===rb)rbAtEnd.push([o,n]);
  }
  prior=r;
 }
}
const q=(a,n)=>a.slice().sort((x,y)=>x-y)[Math.floor(a.length*n)],summary=a=>({n:a.length,p95:q(a,.95),max:Math.max(...a)}),pair=a=>({n:a.length,old:summary(a.map(v=>v[0])),new:summary(a.map(v=>v[1]))});
console.log(JSON.stringify({clips,poses,changed,ballAnchors,protectedActors,old:summary(oldJumps),new:summary(newJumps),qbAtMesh:pair(qbAtMesh),rbAtStart:pair(rbAtStart),rbAtEnd:pair(rbAtEnd)},null,2));
assert(clips>=40&&changed>100&&newWorst<oldWorst&&q(qbAtMesh.map(v=>v[1]),.95)<q(qbAtMesh.map(v=>v[0]),.95)*.5);
