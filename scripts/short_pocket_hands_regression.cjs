'use strict';
// Independent diverse controls; no NFL tracking or percentage tuning.
const fs=require('fs'),path=require('path'),assert=require('node:assert/strict'),root=path.resolve(__dirname,'..');
const B=require(process.argv[2]),W=require(root+'/engine/simulation-worker.js'),lab=require('./diverse_physics_lab.cjs').createDiverseLab(fs.readFileSync(root+'/index.html','utf8'),W,require('./physics_self_play.cjs').createLab);
const covers=['Cover 1','Cover 2','Cover 3','Cover 4','Cover 0 blitz','Cover 2 Man'],n=+(process.argv[3]||36),offset=+(process.argv[4]||0),quickOnly=process.env.AUDIT_QUICK_ONLY==='1';
let options=0,rollout=0,otherPocket=0,eligible=0,changed=[],changedForecast=0,changedRisk=0,base={},trial={},avail=0,attempt=0;
const add=(m,k)=>m[k]=(m[k]||0)+1,summary=done=>({scenarios:done,requested:n,offset,quickOnly,releaseFrames:avail,options,rollout,otherPocket,eligible,baseline:base,trial,changedForecast,changedRisk,attemptChanges:attempt,outcomeChanges:changed.filter(x=>x.outcome[0]!==x.outcome[1]).length,changed});
const checkpoint=done=>{if(process.env.AUDIT_PROGRESS){fs.writeFileSync(process.env.AUDIT_PROGRESS+'.tmp',JSON.stringify(summary(done),null,2));fs.renameSync(process.env.AUDIT_PROGRESS+'.tmp',process.env.AUDIT_PROGRESS);}};
for(let j=0;j<n;j++){
 const q=lab.scenario((quickOnly?'short-pocket-quick-held-20261223:':'short-pocket-hands-held-20261223:')+(offset+j),true);
 if(quickOnly)q.routes=[['slant','hitch','cross','quickout','flat'],['quickout','curl','cross','slant','angle'],['hitch','snag','out','cross','check']][j%3].slice();
 if(j%12===0){q.spot=3;q.need=Math.min(q.need,97);}else if(j%12===1){q.spot=90;q.need=Math.min(q.need,10);}
 for(const dir of (quickOnly?[0]:[-1,0,1])){
  const x=lab.input(q,covers[j%6]),on=structuredClone(x);
  if(dir){x.extended=on.extended=true;x.side=on.side=dir;x.ex=on.ex=.55+(j%3)*.2;x.scenarioInfo.playerRollout=on.scenarioInfo.playerRollout=true;x.scenarioInfo.smoothRollout=on.scenarioInfo.smoothRollout=true;}
  on.scenarioInfo.shortPocketHandsShadow=true;
  for(const release of (quickOnly?[.85,1.05,1.4]:[1.05,1.65,2.4])){
   const job={kind:'throw-probe',release,diagnostics:true},a=B.calculateSimulation(x,job),b=W.calculateSimulation({...x,scenarioInfo:{...x.scenarioInfo,shortPocketHandsShadow:false}},job),c=W.calculateSimulation(on,job);
   assert.deepEqual(a,b,'flag-off drift');assert.deepEqual({...a,candidates:[]},{...c,candidates:[]},'release availability drift');if(a.available)avail++;
   for(let k=0;k<a.candidates.length;k++){
    const aa=a.candidates[k],cc=c.candidates[k];options++;
    if(dir){rollout++;assert.deepEqual(aa,cc,'rollout changed');continue;}
    if(aa.type!=='bullet'||aa.diagnostics.targetDepth<0||aa.diagnostics.targetDepth>12){otherPocket++;assert.deepEqual(aa,cc,'other pocket changed');continue;}
    eligible++;add(base,aa.result);add(trial,cc.result);
    if(aa.catchChance!==cc.catchChance||aa.pickRisk!==cc.pickRisk)changedForecast++;
    if(aa.pickRisk!==cc.pickRisk)changedRisk++;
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
