'use strict';
const assert=require('node:assert/strict'),worker=require('../engine/simulation-worker.js'),api=require('../engine/engine2-timeline.js'),scene=require('../engine/engine2-scene.js');
let count=0,results={};
const check=v=>{assert(v);count++},near=(a,b)=>check(Math.abs(a-b)<2e-5);
for(const direction of [0,-1,1])for(const seed of [443011,445011]){
 const input=api.demoInput(direction,seed),saved=JSON.stringify(input),base=worker.calculateSimulation(input,{kind:'render-timeline'});
 for(const releaseTick of [90,120,480]){
  const probe=worker.calculateSimulation(input,{kind:'throw-probe',release:releaseTick/60});
  for(const receiver of [0,1,4])for(const type of ['bullet','lob']){
   const receipt=worker.calculateSimulation(input,{kind:'render-pass-timeline',receiver,type,releaseTick}),t=api.createPlayTimeline(receipt),p=t.play,b=t.createBall(),pose=t.createPose();
   results[p.result]=(results[p.result]||0)+1;check(JSON.stringify(input)===saved);check(t.entities.length===22);
   if(probe.available){const choice=probe.candidates.find(c=>c.receiver===receiver&&c.type===type);check(choice&&choice.result===p.result);}
   else check(['SACK','PLAY DEAD'].includes(p.result));
   t.sampleInto(0,pose);for(let i=0;i<44;i++)near(pose[i],base.positions[i]);
   for(const at of [0,.4,t.limit/2,t.limit]){
    t.sampleInto(at,pose);t.sampleBallInto(at,b);check(pose.every(Number.isFinite)&&b.every(Number.isFinite));check(b[2]>=0);
    if(p.release===null||at<p.release){near(b[0],pose[0]);near(b[1],pose[1]);}
    if(p.owner>0&&at>=p.arrival){near(b[0],pose[p.owner*2]);near(b[1],pose[p.owner*2+1]);}
   }
   t.sampleBallInto(t.limit,b);for(let i=0;i<3;i++)near(b[i],receipt.ball[receipt.ball.length-3+i]);
   check(t.possessionAt(t.limit)==='dead');
   if(p.release!==null){check(t.possessionAt((p.release+p.arrival)/2)==='flight');if(p.owner>0&&t.limit>p.arrival+1e-6)check(t.possessionAt((p.arrival+t.limit)/2)===(p.result==='COMPLETE'?'offense':'defense'));}
  }
 }
}
check(results.COMPLETE>0&&results.INCOMPLETE>0&&results.INTERCEPTION>0&&results.SACK>0);
const r=worker.calculateSimulation(api.demoInput(0),{kind:'render-pass-timeline',receiver:1,type:'bullet',releaseTick:90});
assert.throws(()=>api.createPlayTimeline({...r,ball:new Float32Array(1)}));count++;
assert.throws(()=>api.createPlayTimeline({...r,play:{...r.play,owner:99}}));count++;
assert.throws(()=>worker.calculateSimulation(api.demoInput(0),{kind:'render-pass-timeline',receiver:9,type:'bullet',releaseTick:90}));count++;
let ellipses=0;scene.paintBall({beginPath(){},ellipse(...a){check(a.every(Number.isFinite));ellipses++},fill(){}},new Float32Array([0,4,2]),420,420,scene.cameraFor('wide',-5,40));check(ellipses===4);
console.log({assertions:count,results,scope:'production worker, V2 reader and mock canvas football'});
