'use strict';
// Actual causal foot locks and football-event guards. Compare only original
// presentation; no changes are made to the worker or world trajectory.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),T=require('../engine/engine2-timeline'),W=require('../engine/simulation-worker'),G=require('../engine/tactical-locomotion'),F=require('../engine/engine2-ground-contacts'),B=require('../engine/engine2-live-preview'),M=require('../engine/engine2-players3d'),S=require('../engine/engine2-skinned-quarterback'),old=require(path.join(process.argv[2]||(()=>{throw Error('Pass exact pre-articulation baseline checkout')})(),'engine/engine2-skinned-quarterback'));
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8'),source=html.slice(html.indexOf('function eventPose('),html.indexOf('// Animate only a nearby opponent at the resolved tackle'));
const cl=(x,a,b)=>Math.max(a,Math.min(b,x)),eventPose=new Function('cl',source+'return eventPose')(cl);
const sub=(a,b)=>a.map((x,i)=>x-b[i]),norm=a=>Math.hypot(...a),dist=(a,b)=>norm(sub(a,b)),dot=(a,b)=>a.reduce((n,x,i)=>n+x*b[i],0);
const jobs=[...Array.from({length:8},(_,i)=>[T.demoInput(i%3-1,550114+i),{kind:'render-pass-timeline',receiver:1,type:'touch',releaseTick:82}]),...['INSIDE ZONE','OUTSIDE ZONE','POWER','COUNTER'].flatMap(run=>[-1,1].map(direction=>[T.demoRunInput(run,direction,443011),{kind:'render-run-timeline'}]))];
let poses=0,protectedPoses=0,changed=0,footSamples=0,guardedEndpoints=0,guardCrossings=0,below=0,oldBelow=0;
const samples={hand:[],elbow:[],shoulder:[],handDelta:[],elbowDelta:[],shoulderDelta:[],handVelOld:[],handVelNew:[],elbowVelOld:[],elbowVelNew:[],guardDelta:[],forwardOld:[],forwardNew:[],backOld:[],backNew:[],upperOld:[],upperNew:[],lowerOld:[],lowerNew:[]};
function analyze(read,roles,until,event,handoffAt){
 const track=G.createTrack(roles,read,null,true),feet=F.create(roles,read,track),prior=[];
 const ordered=roles.map((r,i)=>({r,i})),order=[0,...['cv','ru','ol','rx'].flatMap(r=>ordered.filter(x=>x.r===r).map(x=>x.i))],roleIndex=i=>roles.slice(0,i).filter(r=>r===roles[i]).length,cvN=roles.filter(x=>x==='cv').length;
 for(let s=0;s<=Math.floor(until*60);s++){
  const t=s/60,pts=read(t),m=track(t),f=feet(t),pose=i=>{
   const a={pace:m[i].pace,run:Math.min(1,m[i].pace/8.5),heading:{x:m[i].x,z:m[i].z},plant:m[i].plant,cycle:m[i].travel*2*Math.PI/2.2,...eventPose(event&&Number.isFinite(event.release)&&t<event.release?null:event,t,roles[i],roleIndex(i),cvN)};
   if(i===0&&(!event||(event.result==='HANDOFF'?t<handoffAt:Number.isFinite(event.release)&&t<event.release)))a.carry=true;
   return a;
  };
  const players=order.slice(1).map(i=>({p:pts[i],d:roles[i]==='cv'||roles[i]==='ru',l:roles[i]==='ol'||roles[i]==='ru',i:roles[i]==='rx'?roleIndex(i):-1,pose:pose(i)}));
  const v=B.frame(pts[0],pose(0),players,{offense:{},defense:{}},t,handoffAt,true,false,order.map(i=>({...m[i],footLock:f[i]})));
  for(let i=0;i<22;i++){
   const e=v.timeline.entities[i],r=M.rig(e,v.xy,v.motion,v.contact,i,v.action,true,true,F.horizontal),a=old.retargetArms(structuredClone(r),e,i,v),b=S.retargetArms(structuredClone(r),e,i,v),w=S.freeArmWeight(r,e,i,v);
   assert.deepEqual(S.retargetArms(structuredClone(r),e,i,v),b,'deterministic');poses++;
   if(w===0){assert.deepEqual(a,b,'reserved pose exact');protectedPoses++;}
   if(e.armGuard>.999||v.action.owner===i||v.contact.kind[i]||v.contact.weight[i]>0){assert.equal(w,0);assert.deepEqual(a,b);guardedEndpoints++;}
   const restored=structuredClone(b);
   for(let j=0;j<2;j++)for(const key of ['shoulder','elbow','hand'])restored.limbs[j][key]=a.limbs[j][key];
   assert.deepEqual(restored,a,'ball/feet/hip/trunk or root changed');
   const k=i*8,pace=Math.hypot(v.motion[k+2],v.motion[k+3]),forward=pace>0?v.motion[k+2]/pace:0;
   for(let j=0;j<2;j++){
    const x=a.limbs[j],y=b.limbs[j],idx=i*2+j,p=prior[idx];footSamples++;
    const d={hand:sub(y.hand,x.hand),elbow:sub(y.elbow,x.elbow),shoulder:sub(y.shoulder,x.shoulder)};
    for(const key of ['hand','elbow','shoulder'])assert(y[key].every(Number.isFinite));
    below+=+(y.hand[1]<0||y.elbow[1]<0);oldBelow+=+(x.hand[1]<0||x.elbow[1]<0);
    if(w>0){changed+=+(norm(d.hand)+norm(d.shoulder)>1e-8);for(const key of ['hand','elbow','shoulder'])samples[key].push(norm(d[key]));samples.upperOld.push(dist(x.shoulder,x.elbow));samples.upperNew.push(dist(y.shoulder,y.elbow));samples.lowerOld.push(dist(x.elbow,x.hand));samples.lowerNew.push(dist(y.elbow,y.hand));}
    if(w>.5&&Math.abs(forward)>.7&&pace>4){const step=y.foot[2]+.04,oz=x.hand[2]-x.shoulder[2],nz=y.hand[2]-y.shoulder[2];if(Math.abs(step)>.05){(step*oz<0?samples.forwardOld:samples.backOld).push(Math.abs(oz));(step*nz<0?samples.forwardNew:samples.backNew).push(Math.abs(nz));}}
    if(p){for(const key of ['hand','elbow','shoulder'])samples[key+'Delta'].push(dist(d[key],p.d[key]));samples.handVelOld.push(dist(x.hand,p.x));samples.handVelNew.push(dist(y.hand,p.y));samples.elbowVelOld.push(dist(x.elbow,p.ex));samples.elbowVelNew.push(dist(y.elbow,p.ey));if((p.w===0)!==(w===0)){guardCrossings++;samples.guardDelta.push(Math.max(...['hand','elbow','shoulder'].map(k=>dist(d[k],p.d[k]))));}}
    prior[idx]={d,w,x:x.hand,y:y.hand,ex:x.elbow,ey:y.elbow};
   }
  }
 }
}
for(const [input,job] of jobs){const raw=W.calculateSimulation(input,job),clip=raw.version===3?T.createRunTimeline(raw):T.createPlayTimeline(raw),p=clip.play,ca=clip.createPose(),read=t=>{clip.sampleInto(t,ca);return clip.entities.map((_,i)=>({x:ca[i*2],z:ca[i*2+1]}))},roles=clip.entities.map(e=>e.role==='QB'?'qb':e.role==='OL'?'ol':e.role==='RUSH'?'ru':e.role==='COVER'?'cv':'rx');const cvN=roles.filter(r=>r==='cv').length,ownerRole=roles[p.owner],pickDef=ownerRole==='cv'?roles.slice(0,p.owner).filter(r=>r==='cv').length:ownerRole==='ru'?cvN+roles.slice(0,p.owner).filter(r=>r==='ru').length:null,event=raw.version===3?{i:4,result:'HANDOFF',catchAt:p.mesh,end:clip.limit,runFrames:[{}],deadReason:p.reason}:{i:p.receiver,result:p.result,release:p.release,catchAt:p.owner>=0?p.arrival:null,end:clip.limit,runFrames:p.owner>=0?[{}]:null,deadReason:p.reason,pickDef};analyze(read,roles,clip.limit,event,raw.version===3?p.mesh:null);}
function summary(a){a.sort((x,y)=>x-y);return {n:a.length,p50:a[Math.floor(a.length*.5)]||0,p95:a[Math.floor(a.length*.95)]||0,p99:a[Math.floor(a.length*.99)]||0,max:a.at(-1)||0};}
const result={poses,protectedPoses,changed,footSamples,guardedEndpoints,guardCrossings,below,oldBelow,...Object.fromEntries(Object.entries(samples).map(([k,v])=>[k,summary(v)]))};console.log(JSON.stringify(result,null,2));
assert(changed>0&&below<=oldBelow);assert(result.forwardNew.n>=result.forwardOld.n,'reciprocal arm/foot opposition regressed');assert(result.guardDelta.max<.055&&result.handDelta.max<.08&&result.elbowDelta.max<.085&&result.shoulderDelta.max<.065,'abrupt motion correction');assert(result.handVelNew.max<=result.handVelOld.max+.025&&result.elbowVelNew.max<=result.elbowVelOld.max+.025,'new large motion jump');
