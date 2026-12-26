'use strict';
const assert=require('node:assert/strict'),T=require('../engine/engine2-timeline'),W=require('../engine/simulation-worker'),G=require('../engine/tactical-locomotion'),F=require('../engine/engine2-ground-contacts'),B=require('../engine/engine2-live-preview'),M=require('../engine/engine2-players3d'),S=require('../engine/engine2-skinned-quarterback'),Team=require('../engine/engine2-skinned-team');
const dt=1/60,h=F.horizontal,ids=Array.from({length:22},(_,i)=>i),assets=Team.createFrame(S,M).assets,skinPose=S.makePose();
const cleats=assets.map(a=>Array.from({length:a.vertices.length/S.stride},(_,i)=>a.vertices.slice(i*S.stride,(i+1)*S.stride)).filter(v=>v[6]===11||v[6]===13));
const stats=x=>{let m=x.slice().sort((a,b)=>a-b);return {n:m.length,mean:m.reduce((a,b)=>a+b,0)/Math.max(1,m.length),p50:m[Math.ceil(m.length*.50)-1]||0,p95:m[Math.ceil(m.length*.95)-1]||0,max:m.at(-1)||0}};
function analyze(label,roles,read,entities,limit){
 const track=G.createTrack(roles,read,null,true),feet=F.create(roles,read,track),prev=new Map(),uniforms={offense:{},defense:{}};
 let slipOld=[],slipNew=[],footSpeedOld=[],footSpeedNew=[],ankleExtent=[],kneeOld=[],kneeNew=[],upperOld=[],lowerOld=[],upperNew=[],lowerNew=[],cross=0,eligible=0,contactOld=0,contactNew=0,cycles=0,rapid=0,move=0,skinnedCleats=0,minCleat=Infinity,corrected=0;
 for(let k=0;k<=Math.floor(limit*60);k++){
  const t=k*dt,pts=read(t),causal=track(t),f=feet(t),pose=i=>({pace:causal[i].pace,run:Math.min(1,causal[i].pace/8.5),heading:{x:causal[i].x,z:causal[i].z},plant:causal[i].plant});
  const players=ids.slice(1).map(i=>({p:pts[i],d:entities[i].team==='defense',l:['OL','RUSH'].includes(entities[i].role),i:i-1,pose:pose(i)}));
  const v=B.frame(pts[0],pose(0),players,uniforms,t,null,true,false,causal),trial=B.frame(pts[0],pose(0),players,uniforms,t,null,true,false,causal.map((m,i)=>({...m,footLock:f[i]})));
  const {footLocks,...unchanged}=trial.action;assert.deepEqual(v.action,unchanged);assert.deepEqual(v.xy,trial.xy);assert.deepEqual(v.motion,trial.motion);assert.deepEqual(v.contact,trial.contact);
  for(const i of ids){
   if(label==='constant'&&i!==2)continue;
   const m=causal[i],e=v.timeline.entities[i],b=M.rig(e,v.xy,v.motion,v.contact,i,v.action,true,true,h),z=M.rig(e,trial.xy,trial.motion,trial.contact,i,trial.action,true,true,h),q=prev.get(i),p=pts[i],c=Math.cos(b.angle),s=Math.sin(b.angle),long=m.vx*m.x+m.vz*m.z;
   assert.equal(z.angle,b.angle);assert.deepEqual(z.ballPoint,b.ballPoint);assert.deepEqual(z.torso,b.torso);assert.deepEqual(z.head,b.head);
   for(let j=0;j<2;j++)for(const key of ['hip','shoulder','elbow','hand'])assert.deepEqual(z.limbs[j][key],b.limbs[j][key]);
   assert(z.limbs[0].foot[0]<z.limbs[1].foot[0],z);let current=[];
   if(m.pace>2)move++;
   for(let j=0;j<2;j++){
    const a=f[i].feet[j],l=b.limbs[j],bl=z.limbs[j],old=[p.x+(l.foot[0]*c+l.foot[2]*s)*h,p.z+(-l.foot[0]*s+l.foot[2]*c)*h],fresh=[p.x+(bl.foot[0]*c+bl.foot[2]*s)*h,p.z+(-bl.foot[0]*s+bl.foot[2]*c)*h];
    const phase=((m.gait+(j?.5:0))%1+1)%1,stance=phase>.04&&phase<.46,side=j?1:-1;
    if(m.pace>2){if(side*bl.foot[0]<0)cross++;ankleExtent.push(Math.hypot(bl.foot[0],bl.foot[2]));upperOld.push(Math.hypot(...l.hip.map((x,k)=>x-l.knee[k])));lowerOld.push(Math.hypot(...l.knee.map((x,k)=>x-l.foot[k])));upperNew.push(Math.hypot(...bl.hip.map((x,k)=>x-bl.knee[k])));lowerNew.push(Math.hypot(...bl.knee.map((x,k)=>x-bl.foot[k])));corrected+=+(a.correction>1e-5);}
    if(q&&m.pace>2&&q[j].pace>2){
     const spOld=Math.hypot(old[0]-q[j].old[0],old[1]-q[j].old[1])/dt,spNew=Math.hypot(fresh[0]-q[j].fresh[0],fresh[1]-q[j].fresh[1])/dt;
     footSpeedOld.push(spOld);footSpeedNew.push(spNew);rapid+=+(spNew>30);kneeOld.push(Math.hypot(...l.knee.map((x,k)=>x-q[j].knee[k])));kneeNew.push(Math.hypot(...bl.knee.map((x,k)=>x-q[j].newKnee[k])));
     if(m.plant<.15&&q[j].plant<.15&&Math.abs(long)>m.pace*.94&&Math.abs(Math.atan2(Math.sin(b.angle-q[j].angle),Math.cos(b.angle-q[j].angle)))<.04){eligible++;contactOld+=+(stance&&q[j].stance);contactNew+=+(a.contact&&q[j].newContact);if(stance&&q[j].stance)slipOld.push(spOld);if(a.contact&&q[j].newContact)slipNew.push(spNew);}
     if(j===0&&a.phase<q[j].newPhase)cycles++;
    }
    current.push({old,fresh,pace:m.pace,plant:m.plant,angle:b.angle,stance,newContact:a.contact,newPhase:a.phase,knee:l.knee,newKnee:bl.knee});
   }
   if(k%6===0){
    const group=Team.variantFor(e,i),asset=assets[group],r=structuredClone(z);
    if(e.role==='OL'||e.role==='RUSH'){
     const bent=.16*(1-r.stride)*(1-r.braced)*(1-r.down)*(1-r.stagger),reach=bent;
     r.pelvis[1]-=bent;r.torso[1]-=bent*.90;r.torso[2]+=reach*.7;r.head[1]-=bent*.90;r.head[2]+=reach*.85;
     for(const l of r.limbs){l.hip[1]-=bent;l.knee[1]-=bent*.4;l.knee[2]+=reach*.65;l.shoulder[1]-=bent*.9;l.shoulder[2]+=reach*.7;l.elbow[1]-=bent*.65;l.elbow[2]+=reach;l.hand[1]-=bent*.30;l.hand[2]+=reach*1.25;}
    }
    S.retargetArms(r,e);const skin=S.fillPose(skinPose,asset,r,trial.xy[i*2],trial.xy[i*2+1]);
    for(const vert of cleats[group]){const point=S.cpuSkin(skin.matrices,vert);assert(point.every(Number.isFinite));minCleat=Math.min(minCleat,point[1]);skinnedCleats++;assert(point[1]>=-.001,point);}
   }
   prev.set(i,current);
  }
 }
 return {slipOld:stats(slipOld),slipNew:stats(slipNew),footSpeedOld:stats(footSpeedOld),footSpeedNew:stats(footSpeedNew),kneeOld:stats(kneeOld),kneeNew:stats(kneeNew),upperOld:stats(upperOld),lowerOld:stats(lowerOld),upperNew:stats(upperNew),lowerNew:stats(lowerNew),contactOld,contactNew,eligible,cross,move,ankleExtent:stats(ankleExtent),rapid,cycles,corrected,skinnedCleats,minCleat};
}
const roles=ids.map(i=>i===0?'qb':i===1?'cv':i===2?'rx':'ol'),entities=roles.map((r,i)=>({id:r+i,team:r==='cv'?'defense':'offense',role:r==='qb'?'QB':r==='ol'?'OL':'SKILL'}));
const steady=t=>roles.map((r,i)=>({x:i*1.5,z:r==='qb'?-3*t:r==='cv'?3*t:r==='rx'?8*t:0}));
const constant=analyze('constant',roles,steady,entities,3),steadyFeet=F.create(roles,steady,G.createTrack(roles,steady,null,true));
const cadence=steadyFeet(3)[2].phase-steadyFeet(1)[2].phase; // twice the cycle rate over two seconds
assert(cadence>3.4&&cadence<3.8,cadence);
assert(constant.slipNew.p95<.015&&constant.contactNew>constant.contactOld*.75,constant);
console.log('constant',JSON.stringify({...constant,steadyStepsPerSecond:cadence}));
const clips=[...Array.from({length:8},(_,i)=>[T.demoInput(i%3-1,550114+i),{kind:'render-pass-timeline',receiver:1,type:'touch',releaseTick:82}]),...['INSIDE ZONE','OUTSIDE ZONE','POWER','COUNTER'].flatMap(run=>[-1,1].map(direction=>[T.demoRunInput(run,direction,443011),{kind:'render-run-timeline'}]))];
const aggregate=[];for(const [input,job] of clips){const raw=W.calculateSimulation(input,job),clip=raw.version===3?T.createRunTimeline(raw):T.createPlayTimeline(raw),pos=clip.createPose(),read=t=>{clip.sampleInto(t,pos);return clip.entities.map((_,i)=>({x:pos[2*i],z:pos[2*i+1]}))},roles=clip.entities.map(e=>e.role==='QB'?'qb':e.role==='OL'?'ol':e.role==='RUSH'?'ru':e.role==='COVER'?'cv':'rx');
 const r=analyze(job.kind,roles,read,clip.entities,clip.limit);aggregate.push(r);console.log('clip',JSON.stringify(r));
}

assert(aggregate.every(r=>r.cross===0&&r.minCleat>=-.001&&r.slipNew.p95<.015&&r.kneeNew.p95<r.kneeOld.p95&&r.upperNew.max<.49&&r.lowerNew.max<.49&&r.footSpeedNew.p95<=r.footSpeedOld.p95));
assert(aggregate.reduce((a,r)=>a+r.contactNew,0)>=.70*aggregate.reduce((a,r)=>a+r.contactOld,0));assert(Math.max(...aggregate.map(r=>r.kneeNew.max))<.11);
console.log('Verified live rig causal contact stability, 16 worker clips, bounded knee reach, cleat clearance, cadence and contact coverage');
