'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),M=require('../engine/tactical-locomotion'),F=require('../engine/engine2-ground-contacts'),W=require('../engine/simulation-worker'),T=require('../engine/engine2-timeline');
const rolesFor=clip=>clip.entities.map(e=>e.role==='QB'?'qb':e.role==='OL'?'ol':e.role==='RUSH'?'ru':e.team==='defense'?'cv':'rx');
const reader=clip=>{const pose=clip.createPose();return at=>{clip.sampleInto(Math.min(clip.limit,Math.max(0,at)),pose);return clip.entities.map((_,i)=>({x:pose[2*i],z:pose[2*i+1]}));};};
const contactLists=roles=>roles.map(r=>r==='ol'?roles.flatMap((x,i)=>x==='ru'?[i]:[]):r==='ru'?roles.flatMap((x,i)=>x==='ol'?[i]:[]):null);
function make(roles,read,contact,old=null,at=0){
 let verified=null,maxVerified=-1;
 if(old){verified=M.verifiedPrefix(old.points,old.contacts,t=>{maxVerified=Math.max(maxVerified,t);return read(t);},contact,Math.min(old.base.frameCount(),old.foot.frameCount(),Math.floor(Math.max(0,at)*30)+1));assert(maxVerified<=at+1e-9);}
 const points=verified?.points||new Map(),contacts=verified?.contactRows||new Map(),n=verified?.count||0;
 const r=t=>{const k=Math.round(t*30);if(Math.abs(t-k/30)>1e-8)return read(t);if(!points.has(k))points.set(k,read(t));return points.get(k);};
 const cr=t=>{const k=Math.round(t*30);if(Math.abs(t-k/30)>1e-8)return contact(t);if(!contacts.has(k))contacts.set(k,contact(t));return contacts.get(k);};
 const base=M.createTrack(roles,r,cr,true,n?old.base.copyPrefix(n):null),foot=F.create(roles,r,base,n?old.foot.copyPrefix(n):null);
 return {points,contacts,base,foot,reused:n,sample(t){const m=base(t),f=foot(t,r(t),m);return m.map((p,j)=>({...p,footLock:f[j]}));}};
}
let clips=0,poseChecks=0,verifiedFrames=0,releaseReuse=0,arrivalReuse=0,changedSuffix=0,exactRewind=0,maxYawDeltaFromOracle=0,maxFootDeltaFromOracle=0,actorConstructionsAvoided=0;
function equalPose(a,b){assert.deepEqual(a,b);for(let i=0;i<a.length;i++){maxYawDeltaFromOracle=Math.max(maxYawDeltaFromOracle,Math.abs(a[i].yaw-b[i].yaw));for(let j=0;j<2;j++)maxFootDeltaFromOracle=Math.max(maxFootDeltaFromOracle,Math.abs(a[i].footLock.feet[j].x-b[i].footLock.feet[j].x),Math.abs(a[i].footLock.feet[j].z-b[i].footLock.feet[j].z));poseChecks++;}}
for(const seed of [550115,550116,550117,550118]){
 const input=T.demoInput(seed%3-1,seed),live=T.createTimeline(W.calculateSimulation(input,{kind:'render-timeline'})),play=T.createPlayTimeline(W.calculateSimulation(input,{kind:'render-pass-timeline',receiver:1,type:'touch',releaseTick:82}));
 const lread=reader(live),pread=reader(play),roles=rolesFor(play),lists=contactLists(roles),release=play.play.release,arrive=play.play.arrival;
 if(!Number.isFinite(release)||!Number.isFinite(arrive))continue;
 const liveContact=t=>t>.16?lists:null,passContact=t=>t>.16&&t<=arrive?lists:null;
 // The first resolved flight phase uses exact initial/flight world through arrival;
 // where arrival continuation has not yet committed, the old flight endpoint holds.
 const flightRead=t=>pread(Math.min(t,arrive));
 const before=make(roles,lread,liveContact);for(let k=0;k/60<release;k++)before.sample(k/60);
 const flight=make(roles,flightRead,passContact,before,release),oracleFlight=make(roles,flightRead,passContact);assert(flight.reused>0,'actual release prefix empty');releaseReuse+=flight.reused;verifiedFrames+=flight.reused;actorConstructionsAvoided+=flight.reused*roles.length*2;
 for(let k=Math.floor(release*60);k/60<=Math.min(arrive+.12,play.limit);k++){equalPose(flight.sample(k/60),oracleFlight.sample(k/60));}
 // Same event object gains its actual continuation. The old cached suffix
 // used the prior flight endpoint; require first changed frame invalidation.
 const finishAt=Math.min(arrive+.12,play.limit),continued=make(roles,pread,passContact,flight,finishAt),oracle=make(roles,pread,passContact);arrivalReuse+=continued.reused;verifiedFrames+=continued.reused;actorConstructionsAvoided+=continued.reused*roles.length*2;
 if(continued.reused<flight.base.frameCount())changedSuffix++;
 for(let k=Math.floor(arrive*60);k/60<=play.limit;k++)equalPose(continued.sample(k/60),oracle.sample(k/60));
 for(const at of [release*.5,arrive,release*.3,play.limit]){equalPose(continued.sample(at),oracle.sample(at));exactRewind++;}
 clips++;
}
// Exact in-place arrival revision guard from production source.
const source=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');function get(name){const i=source.indexOf('function '+name+'('),j=source.indexOf('{',i);let n=0;for(let k=j;k<source.length;k++){if(source[k]==='{')n++;if(source[k]==='}'&&--n===0)return source.slice(i,k+1);}throw Error(name);}
const same=new Function(get('sameTacticalEvent')+';return sameTacticalEvent;')();const e={i:1,result:'COMPLETE',release:1.2,catchAt:2.1,airFrames:[]};const snap=x=>({revision:{event:x,air:x?.airFrames,run:x?.runFrames,blocks:x?.runContactFrames,result:x?.result,i:x?.i,release:x?.release,catchAt:x?.catchAt}});let rev=snap(e);assert(same(rev,e));e.runFrames=[];assert(!same(rev,e));rev=snap(e);e.runContactFrames=[];assert(!same(rev,e));rev=snap(e);e.catchAt=2.2;assert(!same(rev,e));assert(!same(snap(null),e));assert(same(snap(null),null));
// Changed exact contact history must stop even with identical world; future samples forbidden.
const rr=['ol','ru'],read=t=>[{x:0,z:t},{x:.7,z:t}],old=make(rr,read,()=>[[1],[0]]);old.sample(2);const next=make(rr,read,t=>t<1?[[1],[0]]:null,old,1.4);assert.equal(next.reused,30);const oracle=make(rr,read,t=>t<1?[[1],[0]]:null);equalPose(next.sample(1.4),oracle.sample(1.4));
assert(clips>=3&&releaseReuse>100&&arrivalReuse>100&&verifiedFrames>200&&changedSuffix>0);assert.equal(maxYawDeltaFromOracle,0);assert.equal(maxFootDeltaFromOracle,0);
console.log({clips,poseChecks,verifiedFrames,releaseReuse,arrivalReuse,changedSuffix,exactRewind,actorConstructionsAvoided,maxYawDeltaFromOracle,maxFootDeltaFromOracle});
