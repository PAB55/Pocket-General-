'use strict';
const assert=require('node:assert/strict');
const bridge=require('../engine/engine2-live-preview'),model=require('../engine/engine2-players3d');
const dt=1/60,angle=(x,z)=>Math.atan2(x,z),diff=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
const smooth=x=>{const u=Math.min(1,Math.max(0,x));return u*u*(3-2*u);};
function maxDelta(angles){return Math.max(...angles.slice(1).map((a,i)=>diff(a,angles[i])));}
function velScenario(caseName,t){
 if(caseName==='stop')return [7*(1-smooth((t-.14)/.23)),0];
 if(caseName==='cut'){const k=smooth((t-.16)/.10);return [7*(1-k),7*k];}
 if(caseName==='reverse'){const k=smooth((t-.15)/.18);return [7*(1-2*k),0];}
 return [0,0];
}
function run(caseName,def=false){
 const path=[[0,0]],before=[],after=[],plants=[];
 for(let i=0;i<60;i++){let v=velScenario(caseName,i*dt),p=path[i];path.push([p[0]+v[0]*dt,p[1]+v[1]*dt]);}
 for(let i=1;i<60;i++){
  const j=Math.max(0,i-5),k=Math.max(0,j-5),now=path[i],prior=path[j],old=path[k],ds=(i-j)*dt,os=Math.max(dt,(j-k)*dt);
  let vx=(now[0]-prior[0])/ds,vz=(now[1]-prior[1])/ds,px=j===k?vx:(prior[0]-old[0])/os,pz=j===k?vz:(prior[1]-old[1])/os,
      pace=Math.hypot(vx,vz),oldPace=Math.hypot(px,pz),plant=.13;
  const x=bridge.presentationMotion({plant,facingEvidence:{vx,vz,px,pz,pace,oldPace}},def);
  assert.ok(Math.abs(Math.hypot(x.x,x.z)-1)<1e-9);
  before.push(pace>.2?angle(vx,vz):def?Math.PI:0);after.push(angle(x.x,x.z));plants.push(x.plant);
 }
 return {oldMax:maxDelta(before),newMax:maxDelta(after),peakPlant:Math.max(...plants),end:after.at(-1)};
}
const stop=run('stop',true),cut=run('cut'),reverse=run('reverse'),idle=run('idle',true);
assert(stop.newMax<stop.oldMax*.50,[stop]);
assert(cut.newMax<cut.oldMax&&cut.peakPlant>.43,[cut]);
assert(reverse.newMax<reverse.oldMax*.75&&diff(reverse.end,-Math.PI/2)<.01,[reverse]);
assert.equal(idle.newMax,0);assert(Math.abs(idle.end-Math.PI)<1e-9);
const players=Array.from({length:21},(_,i)=>({p:{x:i+1,z:0},d:i===0,l:i===0,pose:{pace:3,heading:{x:1,z:0},plant:.6,run:.8,cycle:1,facingEvidence:{vx:4,vz:0,px:0,pz:5,pace:4,oldPace:5}}}));
const qb={x:0,z:0},palette={offense:{},defense:{}};
players[0].pose.engaged=true;players[0].pose.contact=qb;
const far=bridge.frame({x:-.90,z:0},{tackle:.45},players,palette,.55,null,true);
const near=bridge.frame({x:-.18,z:0},{tackle:.45},players,palette,.55,null,true);
// Use the exact object at the recorded position for contact mapping.
players[0].pose.contact={x:-.90,z:0};
const q1=players[0].pose.contact,light=bridge.frame(q1,{tackle:.45},players,palette,.55,null,true);
players[0].pose.contact={x:-.18,z:0};
const q2=players[0].pose.contact,heavy=bridge.frame(q2,{tackle:.45},players,palette,.55,null,true);
assert.equal(far.contact.weight[1],0);assert.equal(near.contact.weight[1],0);
assert(light.contact.weight[1]>.0&&heavy.contact.weight[1]>light.contact.weight[1]);
assert.equal(heavy.contact.kind[0],6);assert(heavy.contact.weight[0]>0&&heavy.contact.weight[0]<.55);
assert.equal(heavy.action.showBall,false);
const base=bridge.frame(q2,{tackle:.45},players,palette,.55,null,false);
assert.deepEqual(base.xy,heavy.xy);assert.deepEqual(base.action,heavy.action);
const z=model.rig(heavy.timeline.entities[2],heavy.xy,heavy.motion,heavy.contact,2,heavy.action,true,false);
const p=model.rig(heavy.timeline.entities[2],heavy.xy,heavy.motion,heavy.contact,2,heavy.action,true,true);
assert(Math.abs(p.limbs[0].foot[2]+.04)<Math.abs(z.limbs[0].foot[2]+.04));
console.log(JSON.stringify({stop,cut,reverse,idle,lightBlock:light.contact.weight[1],heavyBlock:heavy.contact.weight[1],visualOnly:true,authoritativeBall:true}));

// Observe the engine's existing resolved clips at fixed time, rather than browser RAF cadence.
const fs=require('node:fs'),timelines=require('../engine/engine2-timeline'),worker=require('../engine/simulation-worker');
const ui=fs.readFileSync(require.resolve('../index.html'),'utf8'),marker=ui.indexOf('function playerMotion('),end=ui.indexOf('\n}',marker)+2;
const observedMotion=new Function('cl',ui.slice(marker,end)+';return playerMotion;')((x,a,b)=>Math.max(a,Math.min(b,x)));
const clips=[
 ...['INSIDE ZONE','OUTSIDE ZONE','POWER','COUNTER'].flatMap(run=>[-1,1].map(direction=>[timelines.demoRunInput(run,direction,443011),{kind:'render-run-timeline'}])),
 ...[1,2,3,4].map(i=>[timelines.demoInput(i%3-1,550114+i),{kind:'render-pass-timeline',receiver:1,type:'touch',releaseTick:82}])
];
const audit={clips:0,frames:0,poses:0,beforeAbrupt:0,afterAbrupt:0,beforeHalfTurns:0,afterHalfTurns:0};
for(const [input,job] of clips){
 const raw=worker.calculateSimulation(input,job),clip=raw.version===3?timelines.createRunTimeline(raw):timelines.createPlayTimeline(raw),a=clip.createPose(),b=clip.createPose(),c=clip.createPose();
 const last=[];
 for(let k=0;k*dt<=clip.limit;k++){
  const t=k*dt,t1=Math.max(0,t-.08),t2=Math.max(0,t1-.08);
  clip.sampleInto(t,a);clip.sampleInto(t1,b);clip.sampleInto(t2,c);
  const point=(v,i)=>({x:v[2*i],z:v[2*i+1]});
  for(const [i,e] of clip.entities.entries()){
   const m=observedMotion(point(a,i),point(b,i),point(c,i),Math.max(.001,t-t1),Math.max(.001,t1-t2),t,i,null,true),def=e.team==='defense';
   const u=m.pace>.2?angle(m.heading.x,m.heading.z):def?Math.PI:0;
   const refined=bridge.presentationMotion(m,def),v=angle(refined.x,refined.z);
   if(last[i]){
    const d0=diff(last[i][0],u),d1=diff(last[i][1],v);
    audit.beforeAbrupt+=+(d0>Math.PI/4);audit.afterAbrupt+=+(d1>Math.PI/4);
    audit.beforeHalfTurns+=+(d0>Math.PI/2);audit.afterHalfTurns+=+(d1>Math.PI/2);
   }
   last[i]=[u,v];audit.poses++;
  }
  audit.frames++;
 }
 audit.clips++;
}
assert(audit.afterAbrupt<audit.beforeAbrupt*.65,audit);
assert(audit.afterHalfTurns<audit.beforeHalfTurns*.65,audit);
console.log(JSON.stringify(audit));
