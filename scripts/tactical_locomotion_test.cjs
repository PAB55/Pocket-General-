'use strict';
const assert=require('node:assert/strict'),{createTrack,bodyAxes}=require('../engine/tactical-locomotion');
const fixed=t=>[{x:0,z:-Math.min(t,1)*2},{x:0,z:Math.min(t,1)*2},{x:Math.max(0,t-1)*6,z:Math.min(t,1)*6}];
const track=createTrack(['qb','cv','rx'],fixed);
let prev=track(0);
for(let t=1/60;t<3;t+=1/60){
 const now=track(t);
 now.forEach((p,j)=>{assert(Math.abs(Math.hypot(p.x,p.z)-1)<1e-10);assert(p.travel>=prev[j].travel-1e-8);assert(Math.abs(p.yaw-prev[j].yaw)<=11/30+1e-8);assert(p.plant>=0&&p.plant<=1)});
 prev=now;
}
assert(Math.abs(track(.9)[0].yaw)<.001);
assert(Math.abs(track(.9)[1].yaw-Math.PI)<.001);
assert(Math.abs(track(2)[2].yaw-Math.PI/2)<.001);
assert(Math.abs(track(2)[2].travel-11.8)<.31);
assert.deepEqual(track(.7),createTrack(['qb','cv','rx'],fixed)(.7));
assert.equal(bodyAxes(0).view,0);assert.equal(bodyAxes(Math.PI).view,4);assert.equal(bodyAxes(-Math.PI/2).view,6);
assert(bodyAxes(Math.PI/2).width<bodyAxes(0).width);
const stop=createTrack(['rx'],t=>[{x:Math.min(t,1)*6,z:0}]);
assert.equal(stop(2)[0].yaw,stop(4)[0].yaw);
assert.equal(stop(2)[0].travel,stop(4)[0].travel);
console.log('direction, travel, replay, backpedal, stop and cut assertions passed');
// Test actual resolved football clips; preserve authoritative coordinates, no RNG.
const worker=require('../engine/simulation-worker'),timelines=require('../engine/engine2-timeline');
let clips=0,poses=0,headingChanges=0;
for(const [input,job] of [
 ...['INSIDE ZONE','OUTSIDE ZONE','POWER','COUNTER'].flatMap(name=>[-1,1].map(dir=>[timelines.demoRunInput(name,dir,443011),{kind:'render-run-timeline'}])),
 ...[1,2,3,4].map(i=>[timelines.demoInput(i%3-1,550114+i),{kind:'render-pass-timeline',receiver:1,type:'touch',releaseTick:82}])
]){
 const raw=worker.calculateSimulation(input,job),clip=raw.version===3?timelines.createRunTimeline(raw):timelines.createPlayTimeline(raw),buffer=clip.createPose();
 const read=t=>{clip.sampleInto(Math.min(t,clip.limit),buffer);return clip.entities.map((e,i)=>({x:buffer[i*2],z:buffer[i*2+1]}))};
 const roles=clip.entities.map(e=>e.id==='QB'?'qb':e.team==='defense'?(e.role==='RUSH'?'ru':'cv'):(e.role==='OL'?'ol':'rx'));
 const sampler=createTrack(roles,read);
 const initial=read(.3);let last=sampler(0);
 for(let k=1;k/60<=clip.limit;k++){
  const f=sampler(k/60);
  f.forEach((p,i)=>{assert(Number.isFinite(p.yaw)&&p.travel>=last[i].travel-1e-7);assert(Math.abs(p.yaw-last[i].yaw)<=11/30+1e-7);if(Math.abs(p.yaw-last[i].yaw)>.02)headingChanges++;poses++});
  last=f;
 }
 assert.deepEqual(read(.3),initial);
 assert.deepEqual(sampler(.3),createTrack(roles,read)(.3));
 clips++;
}
assert(headingChanges>100);
console.log({clips,poses,headingChanges,authoritativePositionsUnchanged:true});
// Stationary linemen can turn to an actual contact instead of snapping
// instantly when nearest-opponent identity changes. Contact can end without
// switching stance on a single display frame. No future samples or mutation.
const observed=[];
const trench=t=>[{x:0,z:0},{x:t<.35?0:1.5,z:t<.35?-1.1:.2},{x:t<.35?-1.5:0,z:t<.35?.2:1.0}];
const near=(t)=>t>=.10&&t<.75?[[1,2],null,null]:null;
const contactTrack=createTrack(['ol','ru','ru'],t=>{observed.push(t);return trench(t);},near);
let old=contactTrack(0),engagedFrames=0;
for(let k=1;k<=72;k++){
 const t=k/60,now=contactTrack(t);
 assert(observed.at(-1)<=t+1e-9,'contact read anticipated future frame');
 const a=now[0],b=old[0],change=Math.abs(Math.atan2(Math.sin(a.yaw-b.yaw),Math.cos(a.yaw-b.yaw)));
 assert(change<=11/60+1e-7,'contact spin exceeds facing limit');
 assert(Math.abs(a.brace-b.brace)<=1/(60*.12)+1e-7,'abrupt contact stance');
 assert(a.brace>=0&&a.brace<=1);engagedFrames+=a.brace>.9;
 old=now;
}
assert(engagedFrames>15);assert.equal(contactTrack(1.2)[0].brace,0);
assert.equal(contactTrack(1.2)[0].travel,0);
assert.deepEqual(contactTrack(.47),createTrack(['ol','ru','ru'],trench,near)(.47));
console.log({engagedFrames,causalContactPose:true,bracingReleased:true});
