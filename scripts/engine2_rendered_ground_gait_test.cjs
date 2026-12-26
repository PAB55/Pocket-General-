'use strict';
const assert=require('node:assert/strict'),T=require('../engine/engine2-timeline'),W=require('../engine/simulation-worker'),G=require('../engine/tactical-locomotion'),B=require('../engine/engine2-live-preview'),M=require('../engine/engine2-players3d'),S=require('../engine/engine2-skinned-quarterback');
const team=require('../engine/engine2-skinned-team'),assets=team.createFrame(S,M).assets,skinPose=S.makePose();
const cleats=assets.map(a=>Array.from({length:a.vertices.length/S.stride},(_,i)=>a.vertices.slice(i*S.stride,(i+1)*S.stride)).filter(v=>v[6]===11||v[6]===13));
const dt=1/60,identity=Array.from({length:22},(_,i)=>i);
function samples(roles,read,times,entities){
 const track=G.createTrack(roles,read,null,true),standard=G.createTrack(roles,read),out=[],uniforms={offense:{},defense:{}};
 for(const t of times){
  const pts=read(t),causal=track(t),stock=standard(t);assert.deepEqual(stock,causal.map(({gait,vx,vz,...unchanged})=>unchanged));const pose=(i)=>({pace:causal[i].pace,run:Math.min(1,causal[i].pace/8.5),heading:{x:causal[i].x,z:causal[i].z},plant:causal[i].plant,cycle:causal[i].travel*2*Math.PI/2.2});
  const players=identity.slice(1).map(i=>({p:pts[i],d:entities[i].team==='defense',l:['OL','RUSH'].includes(entities[i].role),i:i-1,pose:pose(i)}));
  const v=B.frame(pts[0],pose(0),players,uniforms,t,null,true,false,causal);assert(v.action.groundGait);assert(v.action.causalFacing);
  for(let i=0;i<22;i++){assert.ok(Math.abs(v.xy[i*2]-pts[i].x)<1e-5);assert.ok(Math.abs(v.xy[i*2+1]-pts[i].z)<1e-5);}
  out.push({v,causal,t});
 }
 return out;
}
const horizontal=1.65*1.42;
const world=(xy,i,yaw,p)=>[xy[i*2]+(p[0]*Math.cos(yaw)+p[2]*Math.sin(yaw))*horizontal,xy[i*2+1]+(-p[0]*Math.sin(yaw)+p[2]*Math.cos(yaw))*horizontal];
const angle=(x,z)=>Math.atan2(x,z);
const metrics={};
function analyze(label,rows,ids=identity){
 let prior=new Map(),old=[],trial=[],crossed=0,feet=0,maxSegment=0,minLift=Infinity,stop=0,exact=0,reverse=0,skinnedCleats=0,minCleat=Infinity;
 for(const {v,causal,t} of rows){
  for(const i of ids){
   const e=v.timeline.entities[i],a=M.rig(e,v.xy,v.motion,v.contact,i,v.action,true,true,1),b=M.rig(e,v.xy,v.motion,v.contact,i,v.action,true,true,horizontal),m=causal[i];
   assert.equal(a.angle,b.angle);assert.deepEqual(a.ballPoint,b.ballPoint);assert.equal(a.width,b.width);assert.deepEqual(a.torso,b.torso);assert.deepEqual(a.head,b.head);for(let j=0;j<2;j++)for(const key of ['hip','shoulder','elbow','hand'])assert.deepEqual(a.limbs[j][key],b.limbs[j][key]);
   // Shoulder/hand pose may vary slightly with stride; ball remains authoritative.
   assert.equal(b.limbs.length,2);assert(b.limbs[0].foot[0]<b.limbs[1].foot[0]);assert(Number.isFinite(b.angle));crossed+=+(b.limbs[0].foot[0]>=b.limbs[1].foot[0]);
   if(Math.round(t*60)%6===0){
    const group=team.variantFor(e,i),a=assets[group],r=structuredClone(b);
    if(e.role==='OL'||e.role==='RUSH'){
     const bent=.16*(1-r.stride)*(1-r.braced)*(1-r.down)*(1-r.stagger),reach=bent;
     r.pelvis[1]-=bent;r.torso[1]-=bent*.90;r.torso[2]+=reach*.7;r.head[1]-=bent*.90;r.head[2]+=reach*.85;
     for(const l of r.limbs){l.hip[1]-=bent;l.knee[1]-=bent*.4;l.knee[2]+=reach*.65;l.shoulder[1]-=bent*.9;l.shoulder[2]+=reach*.7;l.elbow[1]-=bent*.65;l.elbow[2]+=reach;l.hand[1]-=bent*.30;l.hand[2]+=reach*1.25;}
    }
    const original=structuredClone(r);S.retargetArms(r,e);assert.deepEqual(r.ballPoint,original.ballPoint);for(let j=0;j<2;j++)for(const key of ["hip","knee","foot","shoulder","hand"])assert.deepEqual(r.limbs[j][key],original.limbs[j][key]);const skin=S.fillPose(skinPose,a,r,v.xy[i*2],v.xy[i*2+1]);
    for(const vert of cleats[group]){const point=S.cpuSkin(skin.matrices,vert);assert(point.every(Number.isFinite));minCleat=Math.min(minCleat,point[1]);skinnedCleats++;assert(point[1]>=-.001,point);}
   }
   const current=[];
   const longitudinal=m.vx*m.x+m.vz*m.z;
   for(let s=0;s<2;s++){
    const p=b.limbs[s],q=a.limbs[s],f=world(v.xy,i,b.angle,p.foot),g=world(v.xy,i,a.angle,q.foot);
    const seg=Math.hypot(...p.foot.map((x,j)=>x-p.knee[j]));maxSegment=Math.max(maxSegment,seg);minLift=Math.min(minLift,p.foot[1]);feet++;
    assert(p.foot[1]>=.065-1e-9);
    if(m.pace<1e-5){assert(Math.abs(p.foot[2]+.04)<1e-8);assert.equal(p.foot[1],.065);stop++;}
    const phase=((m.gait+(s?.5:0))%1+1)%1,stance=phase>.04&&phase<.46;
    const prev=prior.get(i)?.[s];
    if(prev&&stance&&prev.stance&&m.pace>2&&m.plant<.15&&Math.abs(longitudinal)>m.pace*.94&&prev.pace>2&&prev.plant<.15&&Math.abs(Math.atan2(Math.sin(b.angle-prev.angle),Math.cos(b.angle-prev.angle)))<.04){
     trial.push(Math.hypot(f[0]-prev.f[0],f[1]-prev.f[1])/dt);old.push(Math.hypot(g[0]-prev.g[0],g[1]-prev.g[1])/dt);reverse+=+(longitudinal<0);exact++;
    }
    current.push({f,g,stance,pace:m.pace,plant:m.plant,angle:b.angle});
   }
   prior.set(i,current);
  }
 }
 const summarize=x=>{x.sort((a,b)=>a-b);return {n:x.length,p50:x[Math.ceil(x.length*.5)-1],p95:x[Math.ceil(x.length*.95)-1],mean:x.reduce((a,b)=>a+b,0)/x.length,max:x.at(-1)}};
 metrics[label]={old:summarize(old),trial:summarize(trial),feet,crossed,maxSegment,minLift,stop,exact,reverse,skinnedCleats,minCleat};
}
const roles=identity.map(i=>i===0?'qb':i===1?'cv':i===2?'rx':'ol'),entities=roles.map((r,i)=>({id:r+i,team:r==='cv'?'defense':'offense',role:r==='qb'?'QB':r==='ol'?'OL':'SKILL'}));
const times=Array.from({length:181},(_,k)=>k*dt);
analyze('constant-forward-backpedal',samples(roles,t=>roles.map((r,i)=>({x:i*1.5,z:r==='qb'?-3*t:r==='cv'?3*t:r==='rx'?8*t:0})),times,entities),[0,1,2,3]);
const clips=[...Array.from({length:8},(_,i)=>[T.demoInput(i%3-1,550114+i),{kind:'render-pass-timeline',receiver:1,type:'touch',releaseTick:82}]),...['INSIDE ZONE','OUTSIDE ZONE','POWER','COUNTER'].flatMap(run=>[-1,1].map(direction=>[T.demoRunInput(run,direction,443011),{kind:'render-run-timeline'}]))];
for(const [input,job] of clips){const raw=W.calculateSimulation(input,job),clip=raw.version===3?T.createRunTimeline(raw):T.createPlayTimeline(raw);
 const pos=clip.createPose(),read=t=>{clip.sampleInto(t,pos);return clip.entities.map((_,i)=>({x:pos[2*i],z:pos[2*i+1]}))};
 const roles=clip.entities.map(e=>e.role==='QB'?'qb':e.role==='OL'?'ol':e.role==='RUSH'?'ru':e.role==='COVER'?'cv':'rx');
 analyze('clip-'+Object.keys(metrics).length,samples(roles,read,Array.from({length:Math.floor(clip.limit*60)+1},(_,k)=>k*dt),clip.entities));
}
const actual=Object.entries(metrics).filter(([k])=>k.startsWith('clip-')).map(([,v])=>v);assert(actual.every(v=>v.trial.mean<v.old.mean*.65));const c=metrics['constant-forward-backpedal'];assert(c.trial.p95<.015,c);assert(c.old.mean>c.trial.mean*50,c);assert(c.reverse>50,c);assert(c.crossed===0);console.log(JSON.stringify(metrics,null,2));
