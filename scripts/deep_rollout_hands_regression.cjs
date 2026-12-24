'use strict';
// Independent synthetic controls; not NFL spatial calibration.
const fs=require('fs'),path=require('path'),assert=require('node:assert/strict'),root=path.resolve(__dirname,'..');
const B=require(process.argv[2]),W=require(root+'/engine/simulation-worker.js'),lab=require('./diverse_physics_lab.cjs').createDiverseLab(fs.readFileSync(root+'/index.html','utf8'),W,require('./physics_self_play.cjs').createLab);
const covers=['Cover 1','Cover 2','Cover 3','Cover 4','Cover 0 blitz','Cover 2 Man'],n=+(process.argv[3]||48),offset=+(process.argv[4]||0);let count=0,pocket=0,short=0,deep=0,changed=[],changedForecast=0,base={},trial={},avail=0,attempt=0;
const add=(m,k)=>m[k]=(m[k]||0)+1;
const summary=done=>({scenarios:done,offset,requested:n,releaseFrames:avail,options:count,pocket,short,deep,baseline:base,trial,changedForecast,attemptChanges:attempt,outcomeChanges:changed.filter(x=>x.outcome[0]!==x.outcome[1]).length,changed});
const checkpoint=done=>{if(process.env.AUDIT_PROGRESS){fs.writeFileSync(process.env.AUDIT_PROGRESS+'.tmp',JSON.stringify(summary(done),null,2));fs.renameSync(process.env.AUDIT_PROGRESS+'.tmp',process.env.AUDIT_PROGRESS);}};
for(let j=0;j<n;j++){
 const q=lab.scenario('deep-roll-hands-held-20261223:'+(offset+j),true);
 if(j%12===0){q.spot=3;q.need=Math.min(q.need,97);}else if(j%12===1){q.spot=90;q.need=Math.min(q.need,10);}
 for(const dir of [-1,0,1]){
  const x=lab.input(q,covers[j%6]),on=structuredClone(x);
  if(dir){x.extended=on.extended=true;x.side=on.side=dir;x.ex=on.ex=.55+(j%3)*.2;x.scenarioInfo.playerRollout=on.scenarioInfo.playerRollout=true;x.scenarioInfo.smoothRollout=on.scenarioInfo.smoothRollout=true;}
  on.scenarioInfo.deepRolloutHandsShadow=true;
  for(const release of [1.45,2.1,2.75]){
   const job={kind:'throw-probe',release,diagnostics:true},a=B.calculateSimulation(x,job),b=W.calculateSimulation({...x,scenarioInfo:{...x.scenarioInfo,deepRolloutHandsShadow:false}},job),c=W.calculateSimulation(on,job);assert.deepEqual(a,b,'flag-off drift');assert.deepEqual({...a,candidates:[]},{...c,candidates:[]},'release availability drift');if(a.available)avail++;
   for(let k=0;k<a.candidates.length;k++){
    const aa=a.candidates[k],cc=c.candidates[k];count++;
    if(!dir){pocket++;assert.deepEqual(aa,cc,'pocket changed');continue;}
    if(aa.diagnostics.targetDepth<=18){short++;assert.deepEqual(aa,cc,'short changed');continue;}
    deep++;add(base,aa.result);add(trial,cc.result);
    if(aa.catchRisk!==cc.catchRisk||aa.catchChance!==cc.catchChance||aa.pickRisk!==cc.pickRisk)changedForecast++;
    if(aa.diagnostics.actualAttempt?.elapsed!==cc.diagnostics.actualAttempt?.elapsed)attempt++;
    if(aa.result!==cc.result||aa.diagnostics.actualAttempt?.elapsed!==cc.diagnostics.actualAttempt?.elapsed){
     changed.push({j,dir,release,cover:covers[j%6],spot:q.spot,receiver:aa.receiver,type:aa.type,depth:aa.diagnostics.targetDepth,outcome:[aa.result,cc.result],risk:[aa.pickRisk,cc.pickRisk],chance:[aa.catchChance,cc.catchChance],actual:[aa.diagnostics.actualAttempt,cc.diagnostics.actualAttempt],reasons:[aa.diagnostics.deadReason,cc.diagnostics.deadReason]});
    }
   }
  }
 }
 checkpoint(j+1);
}
console.log(JSON.stringify(summary(n),null,2));
