'use strict';
const assert=require('node:assert/strict'),fs=require('fs'),T=require('../engine/engine2-timeline'),W=require('../engine/simulation-worker'),G=require('../engine/tactical-locomotion'),B=require('../engine/engine2-live-preview'),M=require('../engine/engine2-players3d'),S=require('../engine/engine2-skinned-quarterback');
const html=fs.readFileSync(require('path').join(__dirname,'../index.html'),'utf8'),source=html.slice(html.indexOf('function eventPose('),html.indexOf('// Animate only a nearby opponent at the resolved tackle'));
const eventPose=new Function('cl',source+'return eventPose')((x,a,b)=>Math.max(a,Math.min(b,x)));
const dt=1/60,dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i])),sub=(a,b)=>a.map((x,i)=>x-b[i]),norm=a=>Math.hypot(...a),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),cl=(x,a,b)=>Math.max(a,Math.min(b,x));
const jobs=[...Array.from({length:8},(_,i)=>[T.demoInput(i%3-1,550114+i),{kind:'render-pass-timeline',receiver:1,type:'touch',releaseTick:82}]),...['INSIDE ZONE','OUTSIDE ZONE','POWER','COUNTER'].flatMap(run=>[-1,1].map(direction=>[T.demoRunInput(run,direction,443011),{kind:'render-run-timeline'}]))];
const gpuSamples=[];const stats={}, velocities={old:[],next:[],delta:[],guard:[],elbowOld:[],elbowNew:[],rollOld:[],rollNew:[]};let poses=0,free=0,strong=0,changed=0,constrained=0,nonArm=0,replay=0,ground=0,below=0,belowOld=0,nearContact=0,maxCorrection=0,maxRange=0,maxFlex=0,guardCrossings=0,guardJumps=0;
const add=(a,b)=>a.map((x,i)=>x+b[i]),mul=(a,k)=>a.map(x=>x*k),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const shape=S.asset(M,'skill','low'),oldBind=shape.bindBones.map(b=>S.basis(...b));
function armAxes(r,j){const l=r.limbs[j],b=6+j*6,w=l.elbow.map((x,i)=>x+(l.hand[i]-x)*.74),plane=S.armPlane(l,j===0?-1:1);return [[l.shoulder,l.elbow],[l.elbow,w],[w,l.hand]].map((v,k)=>S.stableArmBasis(...v,plane,shape.armCalibration[b+k],oldBind[b+k]));}
function roll(a,b){const c=cl(dot(a.y,b.y),-1,1);if(c<-.999999)return null;const k=cross(a.y,b.y),x=add(add(a.x,cross(k,a.x)),mul(cross(k,cross(k,a.x)),1/(1+c)));return Math.acos(cl(dot(x,b.x)/(norm(x)||1),-1,1))*180/Math.PI;}
function analyze(label,read,roles,until,event=null,handoffAt=null){
 const track=G.createTrack(roles,read,null,true),prior=[],counts={forward:[],backpedal:[],shuffle:[]},uniforms={offense:{},defense:{}};
 const byRole=roles.map((r,i)=>({r,i})),ordered=[...byRole.filter(x=>x.r==='cv'),...byRole.filter(x=>x.r==='ru'),...byRole.filter(x=>x.r==='ol'),...byRole.filter(x=>x.r==='rx')].map(x=>x.i),order=[0,...ordered];
 const roleIndex=i=>roles.slice(0,i).filter(x=>x===roles[i]).length,cvN=roles.filter(x=>x==='cv').length;
 for(let step=0;step<=Math.floor(until*60);step++){
  const t=step*dt,pts=read(t),c=track(t),pose=i=>{
   const m={pace:c[i].pace,run:Math.min(1,c[i].pace/8.5),heading:{x:c[i].x,z:c[i].z},plant:c[i].plant,cycle:c[i].travel*2*Math.PI/2.2,...eventPose(event&&Number.isFinite(event.release)&&t<event.release?null:event,t,roles[i],roleIndex(i),cvN)};
   if(i===0&&(!event||Number.isFinite(event.release)&&t<event.release))m.carry=true;
   return m;
  };
  const players=ordered.map(i=>({p:pts[i],d:roles[i]==='cv'||roles[i]==='ru',l:roles[i]==='ol'||roles[i]==='ru',i:roles[i]==='rx'?roleIndex(i):-1,pose:pose(i)}));
  const v=B.frame(pts[0],pose(0),players,uniforms,t,handoffAt,true,false,order.map(i=>c[i]));assert(v.action.groundGait);if(label.startsWith("clip-")&&step%20===0)gpuSamples.push(v);
  for(let i=0;i<22;i++){
   const e=v.timeline.entities[i],r=M.rig(e,v.xy,v.motion,v.contact,i,v.action,true,true),old=S.retargetArms(structuredClone(r),e),now=S.retargetArms(structuredClone(r),e,i,v),weight=S.freeArmWeight(r,e,i,v);
   const again=S.retargetArms(structuredClone(r),e,i,v);assert.deepEqual(again,now);replay++;
   const restored=structuredClone(now);for(let j=0;j<2;j++){restored.limbs[j].elbow=old.limbs[j].elbow;restored.limbs[j].hand=old.limbs[j].hand;}assert.deepEqual(restored,old,'non-arm pose or ball changed');nonArm++;
   poses++;free+=+(weight>0);strong+=+(weight>.5);
   const long=v.motion[i*8+2],lat=v.motion[i*8+3],pace=Math.hypot(long,lat),category=Math.abs(long)<pace*.62?'shuffle':long<0?'backpedal':'forward';
   for(let j=0;j<2;j++){
    const a=old.limbs[j],b=now.limbs[j],d=dist(a.hand,b.hand),idx=i*2+j;
    assert(b.hand.every(Number.isFinite)&&b.elbow.every(Number.isFinite));maxCorrection=Math.max(maxCorrection,d);assert(d<=.120001);
    assert.deepEqual(a.foot,b.foot);assert.deepEqual(a.shoulder,b.shoulder);ground++;
    if(weight===0){assert.deepEqual(a.hand,b.hand);assert.deepEqual(a.elbow,b.elbow);constrained++;}
    else if(d>1e-5)changed++;
    if(e.armGuard>0.999||v.action.owner===i||v.contact.kind[i]||v.contact.weight[i]>0){assert.equal(weight,0);nearContact++;}
    const u=dist(b.shoulder,b.elbow),l=dist(b.elbow,b.hand),reach=dist(b.shoulder,b.hand),flex=(Math.PI-Math.acos(cl(dot(sub(b.shoulder,b.elbow),sub(b.hand,b.elbow))/(u*l),-1,1)))*180/Math.PI;
    maxRange=Math.max(maxRange,reach);maxFlex=Math.max(maxFlex,flex);below+=+(b.elbow[1]<0||b.hand[1]<0);belowOld+=+(a.elbow[1]<0||a.hand[1]<0);
    if(weight>.25&&Math.abs(b.foot[2]+.04)>.04&&Math.abs(long)>.25){
     const foot=b.foot[2]+.04,oh=a.hand[2]-a.shoulder[2],nh=b.hand[2]-b.shoulder[2];
     counts[category].push([foot,oh,nh,weight]);
    }
    const axesOld=e.role==='SKILL'?armAxes(old,j):null,axesNew=e.role==='SKILL'?armAxes(now,j):null;const p=prior[idx];if(p){
     velocities.old.push(dist(a.hand,p.a));velocities.next.push(dist(b.hand,p.b));velocities.elbowOld.push(dist(a.elbow,p.elbowA));velocities.elbowNew.push(dist(b.elbow,p.elbowB));if(axesOld&&p.axesOld)for(let k=0;k<3;k++){const a=roll(p.axesOld[k],axesOld[k]),b=roll(p.axesNew[k],axesNew[k]);if(a!==null&&b!==null){velocities.rollOld.push(a);velocities.rollNew.push(b);}}velocities.delta.push(dist(sub(b.hand,a.hand),p.correction));
     if((weight===0)!==(p.weight===0)){guardCrossings++;const jump=dist(sub(b.hand,a.hand),p.correction);velocities.guard.push(jump);guardJumps+=+(jump>.09);}
    }
    prior[idx]={a:a.hand,b:b.hand,elbowA:a.elbow,elbowB:b.elbow,axesOld,axesNew,correction:sub(b.hand,a.hand),weight};
   }
  }
 }
 const summary={};for(const [k,rows] of Object.entries(counts)){const n=rows.length,op=i=>rows.filter(x=>x[0]*x[i]<0).length;summary[k]={n,oldOpp:op(1),newOpp:op(2)};}stats[label]=summary;
}
// Controlled forward/backpedal/shuffle with distant opponents and stable
// body-facing track, then dense actual worker/tactical trajectory samples.
const roles=Array.from({length:22},(_,i)=>i===0?'qb':i===1?'cv':i===2?'rx':i===3?'cv':i===4?'rx':i===5?'cv':i===6?'rx':i<12?'ru':'ol');
// Real bridge expects 21 roles; deliberately spaced synthetic actors to
// test free motion in each direction independent of nearby contact.
analyze('constant',t=>roles.map((r,i)=>({x:i*12+(i===5?3*t:i===6?-4*t:0),z:i===1?5*t:i===2?8*t:i===3?-6*t:i===4?-7*t:0})),roles,3);
let seq=0;
for(const [input,job] of jobs){const raw=W.calculateSimulation(input,job),clip=raw.version===3?T.createRunTimeline(raw):T.createPlayTimeline(raw),p=clip.play,ca=clip.createPose(),read=t=>{clip.sampleInto(t,ca);return clip.entities.map((_,i)=>({x:ca[2*i],z:ca[2*i+1]}));},roles=clip.entities.map(e=>e.role==='QB'?'qb':e.role==='OL'?'ol':e.role==='RUSH'?'ru':e.role==='COVER'?'cv':'rx');
 const cvN=roles.filter(r=>r==='cv').length,ownerRole=roles[p.owner],pickDef=ownerRole==='cv'?roles.slice(0,p.owner).filter(r=>r==='cv').length:ownerRole==='ru'?cvN+roles.slice(0,p.owner).filter(r=>r==='ru').length:null;
 const event=raw.version===3?{i:4,result:'HANDOFF',catchAt:p.mesh,end:clip.limit,runFrames:[{}],deadReason:p.reason}:{i:p.receiver,result:p.result,release:p.release,catchAt:p.owner>=0?p.arrival:null,end:clip.limit,runFrames:p.owner>=0?[{}]:null,deadReason:p.reason,pickDef};
 analyze('clip-'+(++seq),read,roles,clip.limit,event,raw.version===3?p.mesh:null);
}
// Exact guard interval tests for caught/miss/tip, plus fully constrained
// event endpoints with zero free arm modulation, including short release.
for(const [event,key,i,centre] of [
 [{i:0,result:'COMPLETE',release:1,catchAt:2,end:2.8,runFrames:[{}]},'rx',0,2],
 [{i:0,result:'INCOMPLETE',release:1,end:2,catchAttempt:{elapsed:.50}},'rx',0,1.5],
 [{i:0,result:'INCOMPLETE',release:1,end:2,passContact:{kind:'tip',defender:0,at:.42}},'cv',0,1.42]
]){
 for(let t=centre-.5;t<=centre+.5;t+=.001){const p=eventPose(event,t,key,i,7);if(p.catchBlend>0||p.missBlend>0||p.tipBlend>0||p.carry)assert(p.armGuard>=.999999);}
}
// Fixed local-facing controlled samples ensure forward, backpedal and
// shuffle actually exercise the grounded phase (not a tactical yaw change).
const fixed={};
for(const [name,long,lat] of [['forward',6,0],['backpedal',-6,0],['shuffle',0,6]]){
 const n=22,i=1,xy=new Float32Array(n*2),motion=new Float32Array(n*8),kind=new Uint8Array(n),weight=new Float32Array(n),partner=new Int8Array(n).fill(-1),entities=Array.from({length:n},(_,j)=>({role:j===0?'QB':j===i?'SKILL':'OL',team:j<11?'offense':'defense',id:'A'+j,armGuard:0}));
 for(let j=0;j<n;j++){xy[j*2]=j*12;motion[j*8+1]=1;}
 const e=entities[i],data={timeline:{entities},xy,motion,contact:{kind,weight,partner},action:{owner:0,groundGait:true,causalFacing:true}},k=i*8;
 motion[k+2]=long;motion[k+3]=lat;motion[k+6]=.05;motion[k+7]=.8;let count=0,oldOpp=0,newOpp=0,counter=0;
 for(let step=0;step<180;step++){
  motion[k+4]=step/60;motion[k+5]=8+step/20;
  const r=M.rig(e,xy,motion,data.contact,i,data.action,true,true),old=S.retargetArms(structuredClone(r),e),now=S.retargetArms(structuredClone(r),e,i,data);assert(S.freeArmWeight(r,e,i,data)>.8);
  for(let j=0;j<2;j++){const a=old.limbs[j],b=now.limbs[j],foot=b.foot[2]+.04,side=j===0?-1:1,slide=b.foot[0]-side*(.107+r.plant*.047);
   if(name==='shuffle'){if(Math.abs(slide)>.008){count++;counter+=+((b.hand[0]-side*.235)*slide<0);}}
   else if(Math.abs(foot)>.04){count++;oldOpp+=+(foot*(a.hand[2]-a.shoulder[2])<0);newOpp+=+(foot*(b.hand[2]-b.shoulder[2])<0);}
  }
  // Every direct event/brace guard must preserve the baseline hand and
  // retargeted elbow exactly, including partial active event envelopes.
  for(const a of [{owner:i},{catchReceiver:i,catchReach:.01},{missReceiver:i,missBlend:.01},{tipDefender:i,tipBlend:.01},{exchangeWith:i,exchange:.01}]){
   const d={...data,action:{...data.action,...a}};assert.equal(S.freeArmWeight(r,e,i,d),0);assert.deepEqual(S.retargetArms(structuredClone(r),e,i,d),old);
  }
  kind[i]=4;weight[i]=.01;assert.equal(S.freeArmWeight(r,e,i,data),0);assert.deepEqual(S.retargetArms(structuredClone(r),e,i,data),old);kind[i]=0;weight[i]=0;
 }
 fixed[name]={count,oldOpp,newOpp,counter};console.log('FIXED',name,fixed[name]);if(name==='shuffle')assert(counter>count*.75);else assert(newOpp>=oldOpp&&newOpp>count*.65);
}
const aggregate={forward:{n:0,oldOpp:0,newOpp:0},backpedal:{n:0,oldOpp:0,newOpp:0},shuffle:{n:0,oldOpp:0,newOpp:0}};
for(const [k,s] of Object.entries(stats))if(k!=='constant')for(const [cat,v] of Object.entries(s))for(const col of ['n','oldOpp','newOpp'])aggregate[cat][col]+=v[col];
function summary(x){x.sort((a,b)=>a-b);return {n:x.length,p50:x[Math.floor(x.length*.5)],p95:x[Math.floor(x.length*.95)],p99:x[Math.floor(x.length*.99)],max:x.at(-1),gt09:x.filter(v=>v>.09).length};}
const oldVel=summary(velocities.old),newVel=summary(velocities.next),elbowOld=summary(velocities.elbowOld),elbowNew=summary(velocities.elbowNew),rollOld=summary(velocities.rollOld),rollNew=summary(velocities.rollNew),correction=summary(velocities.delta),guard=summary(velocities.guard);
assert(aggregate.forward.newOpp>aggregate.forward.oldOpp&&aggregate.backpedal.newOpp>aggregate.backpedal.oldOpp);
assert(guardJumps===0&&guard.max<.05,'guard transition jump');assert(newVel.p95<=oldVel.p95&&newVel.p99<=oldVel.p99&&newVel.max<=oldVel.max&&below<=belowOld,'hand continuity or ground regression');assert(elbowNew.p95<=elbowOld.p95&&elbowNew.p99<=elbowOld.p99&&elbowNew.max<=elbowOld.max&&rollNew.p95<=rollOld.p95&&rollNew.p99<=rollOld.p99&&rollNew.max<=rollOld.max,'elbow or roll continuity regression');
console.log({constant:stats.constant,fixed,aggregate,poses,free,strong,changed,constrained,nonArm,replay,ground,below,belowOld,nearContact,maxCorrection,maxRange,maxFlex,guardCrossings,guardJumps,old:oldVel,next:newVel,elbowOld,elbowNew,rollOld,rollNew,correction,guard});

// Actual ground-gait GPU palette A/B and CPU preparation benchmark.
if(process.argv[2]){
 const path=require('path'),{performance}=require('node:perf_hooks'),load=n=>require(path.join(process.argv[2],'engine',n)),old=load('engine2-resident-mesh'),os=load('engine2-skinned-quarterback'),ot=load('engine2-skinned-team'),now=require('../engine/engine2-resident-mesh'),nt=require('../engine/engine2-skinned-team'),f0=old.createFrame(),f1=now.createFrame();
 const project=(x,z,w,h,c)=>{const u=(c.top-z)/c.depth,den=1-.32*Math.max(-.5,Math.min(1.15,u)),v=.68*u/den;return {x:w/2+x*((w-4)/(160/3))*(.83+.17*v),y:h*v,scale:.70/den};};
 const args=gpuSamples.map(v=>[v,M,384,400,{top:v.xy[1]+36,depth:58},project]);let actors=0,unchangedRows=0,constrainedRows=0,changedRows=0;
 for(const p of args){
  const v=p[0],a=old.buildInto(f0,...p,os,ot),b=now.buildInto(f1,...p,S,nt),x=a.teamSkin,y=b.teamSkin;assert.deepEqual(a.silhouettes,b.silhouettes);assert.deepEqual(x.actors,y.actors);assert.deepEqual(x.counts,y.counts);assert.deepEqual(x.streams,y.streams);
  for(let i=0;i<22;i++)if(x.actors[i]>=0){actors++;const e=v.timeline.entities[i],r=M.rig(e,v.xy,v.motion,v.contact,i,v.action,true,true),w=S.freeArmWeight(r,e,i,v);
   for(let j=0;j<15;j++){const k=(i*15+j)*12,arm=[6,7,8,12,13,14].includes(j),xx=x.matrixTexture.slice(k,k+12),yy=y.matrixTexture.slice(k,k+12);if(!arm||w===0){assert.deepEqual(xx,yy);if(arm)constrainedRows+=3;else unchangedRows+=3;}else if(xx.some((n,k)=>n!==yy[k]))changedRows+=3;}
  }
 }
 const times={old:[],new:[]};for(let i=0;i<6;i++)for(const k of i%2?['old','new']:['new','old'])for(const p of args){const t=performance.now();if(k==='old')old.buildInto(f0,...p,os,ot);else now.buildInto(f1,...p,S,nt);times[k].push(performance.now()-t);}
 console.log('GROUNDED_GPU_PALETTE',{frames:args.length,actors,unchangedRows,constrainedRows,changedRows,old:summary(times.old),new:summary(times.new)});
}
