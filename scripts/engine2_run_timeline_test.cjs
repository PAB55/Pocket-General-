'use strict';
const assert=require('node:assert/strict'),worker=require('../engine/simulation-worker'),api=require('../engine/engine2-timeline'),scene=require('../engine/engine2-scene');
let plays=0,checks=0,broken=0,cuts=0,blocked=0,tackles=0,td=0;
const check=v=>{assert(v);checks++;},near=(a,b)=>check(Math.abs(a-b)<3e-5);
for(const concept of ['INSIDE ZONE','OUTSIDE ZONE','POWER','COUNTER'])for(const dir of [-1,1])for(const seed of [1,2,3,4,5,7,12,21,32,83,443011,445011]){
 const input=api.demoRunInput(concept,dir,seed);
 if(seed===32)input.s[3]=96;
 const frozen=JSON.stringify(input),base=worker.calculateSimulation(input,{kind:'agent-run',learningTrace:true}),r=worker.calculateSimulation(input,{kind:'render-run-timeline'}),t=api.createRunTimeline(r);
 check(JSON.stringify(input)===frozen);check(base.result===t.play.result);check(base.gain===t.play.gain);near(base.end,t.limit);check(base.deadReason===t.play.reason||base.failedMesh);
 const pose=t.createPose(),ball=t.createBall(),saved=t.createPose();t.sampleInto(t.limit,saved);check(t.possessionAt(t.limit)==='dead');
 if(t.play.mesh!==null){
  check(t.possessionAt(t.play.mesh/2)==='qb');check(t.possessionAt(t.play.mesh)==='offense'||t.limit===t.play.mesh);
  for(const f of [0,Math.floor(base.learningTrace.runFrames.length/2),base.learningTrace.runFrames.length-1]){
   const at=Math.min(t.limit,t.play.mesh+f/60);
   t.sampleInto(at,pose);t.sampleBallInto(at,ball);
   near(ball[0],base.learningTrace.runFrames[f].runner.x);near(ball[1],base.learningTrace.runFrames[f].runner.z);
   near(ball[0],pose[10]);near(ball[1],pose[11]);
   if(f===0)t.sampleInto(0,pose);
  }
  t.sampleInto(t.limit,pose);check(pose.every((v,i)=>v===saved[i]));
 }
 const before=broken;for(const e of t.events){
  const at=e.at;t.sampleInto(at,pose);near(pose[10],e.x);near(pose[11],e.z);
  if(e.kind==='broken')broken++;
  if(e.kind==='cut')cuts++;
  if(e.kind==='tackle'){tackles++;near(e.at,t.limit);}
 }
 check(broken-before===t.play.brokenTackles);
 blocked+=r.blocks.filter(row=>row.length).length;td+=Number(t.play.reason==='TOUCHDOWN');plays++;
}
const gap=api.demoRunInput('POWER',1);gap.s[6][4][0][0]=26;
const failed=api.createRunTimeline(worker.calculateSimulation(gap,{kind:'render-run-timeline'}));
check(failed.play.mesh===null&&failed.play.result==='SACK'&&failed.possessionAt(0)==='qb');
const sample=worker.calculateSimulation(api.demoRunInput('OUTSIDE ZONE',1),{kind:'render-run-timeline'}),t=api.createRunTimeline(sample);
assert.throws(()=>api.createRunTimeline({...sample,blocks:[[[0,12]]]}));checks++;
assert.throws(()=>api.createRunTimeline({...sample,events:[{at:999,kind:'tackle',x:0,z:0,defender:12}]}));checks++;
let strokes=0;const ctx={beginPath(){},moveTo(...x){check(x.every(Number.isFinite))},lineTo(...x){check(x.every(Number.isFinite))},stroke(){strokes++},ellipse(...x){check(x.every(Number.isFinite))},fill(){}};
for(const at of [t.play.mesh,t.play.mesh+.1,t.limit]){const p=t.createPose();t.sampleInto(at,p);scene.paintRunEvidence(ctx,t,at,p,420,420,scene.cameraFor('wide',-5,40));}
check(strokes>0&&blocked>0&&tackles>0&&cuts>0&&broken>0&&td>0);
console.log({plays,checks,blockedFrames:blocked,tackles,broken,cuts,touchdowns:td,failedMesh:true});
