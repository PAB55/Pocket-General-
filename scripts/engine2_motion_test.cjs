'use strict';
const assert=require('node:assert/strict'),worker=require('../engine/simulation-worker.js'),api=require('../engine/engine2-timeline.js'),motion=require('../engine/engine2-motion.js'),scene=require('../engine/engine2-scene.js');
let assertions=0,clips=0,draws=0;
const check=(v,message)=>{assert(v,message);assertions++},near=(a,b,tol=2e-4)=>check(Math.abs(a-b)<=tol,`${a} != ${b}`);
function verify(t){
 const track=motion.buildMotionTrack(t),out=track.createPose(),again=track.createPose(),p=t.createPose(),before=t.createPose();
 check(track.stride===8&&track.hz===30&&out.length===176);
 const lastTravel=new Float32Array(22);
 for(let i=0;i<=Math.ceil(t.limit*30);i++){
  const time=Math.min(i/30,t.limit);t.sampleInto(time,before);track.sampleInto(time,out);t.sampleInto(time,p);
  check(p.every((v,j)=>v===before[j]),'motion changed physics pose');check(out.every(Number.isFinite));
  for(let j=0;j<22;j++){
   const k=j*8;near(Math.hypot(out[k],out[k+1]),1);check(out[k+2]>=0);check(Math.abs(out[k+4])<=12.001);check(out[k+5]+1e-5>=lastTravel[j]);lastTravel[j]=out[k+5];
   check(out[k+6]>=0&&out[k+6]<=1&&out[k+7]>=0&&out[k+7]<=1);
  }
 }
 for(const time of [t.limit*.83,.17,t.limit,0,t.limit*.83]){
  track.sampleInto(time,out);track.sampleInto(time,again);check(out.every((v,j)=>v===again[j]),'nondeterministic seek');
  for(let j=0;j<22;j++)near(Math.hypot(out[j*8],out[j*8+1]),1);
 }
 clips++;
}
for(const direction of [0,-1,1])for(const seed of [443011,445011]){
 const input=api.demoInput(direction,seed);
 verify(api.createTimeline(worker.calculateSimulation(input,{kind:'render-timeline'})));
 verify(api.createPlayTimeline(worker.calculateSimulation(input,{kind:'render-pass-timeline',receiver:1,type:'touch',releaseTick:90})));
}
const entities=Array.from({length:22},(_,i)=>({id:i===0?'QB':String(i),team:i<11?'offense':'defense'}));
const synthetic={entities,limit:1.019,createPose:()=>new Float32Array(44),sampleInto(t,out){out.fill(0);out[2]=t*4;out[5]=-t*3;out[6]=t<.5?t*5:2.5;out[7]=t<.5?0:(t-.5)*5;return out;}};
const tr=motion.buildMotionTrack(synthetic),o=tr.createPose();
tr.sampleInto(.4,o);near(o[2],0);near(o[5],0);near(o[6],0);near(o[7],0);near(o[10],4);near(o[13],1.6);near(o[18],3);near(o[21],1.2);
tr.sampleInto(synthetic.limit,o);near(o[13],4*synthetic.limit);near(o[21],3*synthetic.limit);
tr.sampleInto(999,o);const terminal=Array.from(o);tr.sampleInto(synthetic.limit,o);check(o.every((v,i)=>v===terminal[i]));
let failed=0;for(const [t,v] of [[NaN,o],[0,new Float32Array(1)]])try{tr.sampleInto(t,v)}catch{failed++}check(failed===2);
verify(synthetic);
const pose=new Float32Array(44),vel=new Float32Array(44);for(let i=0;i<22;i++){pose[i*2]=(i%5)-2;pose[i*2+1]=(i*7)%11;}
const cam=scene.cameraFor('wide',-5,40),order=Array.from({length:22},(_,i)=>i).sort((a,b)=>pose[b*2+1]-pose[a*2+1]||a-b);
for(const loco of [null,tr.createPose()]){
 if(loco)tr.sampleInto(.7,loco);
 const translations=[],ctx={beginPath(){},ellipse(...a){check(a.every(Number.isFinite));},fill(){},save(){},restore(){},rotate(a){check(Number.isFinite(a))},translate(x,y){translations.push([x,y]);}};
 scene.paintPlayers(ctx,synthetic,pose,vel,420,420,cam,loco);
 check(translations.length===22);for(let i=0;i<22;i++){const j=order[i],p=scene.project(pose[j*2],pose[j*2+1],420,420,cam);near(translations[i][0],p.x);near(translations[i][1],p.y);}
 draws+=translations.length;
}
console.log({assertions,clips,draws,scope:'physical replay locomotion, fractional endpoint, deterministic seek, stable shared painter order'});
