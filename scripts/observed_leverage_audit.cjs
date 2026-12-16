'use strict';
// Paired, shadow-only observed-motion coverage diagnostic.
function runAudit(lab,worker,baselineWorker,seed,n){
 if(!Number.isSafeInteger(seed)||!Number.isInteger(n)||n<30||n>1200||n%30)throw Error("Use complete 30-scenario blocks");
 const schemes=["Cover 1","Cover 2","Cover 3","Cover 4","Cover 0 blitz","Cover 2 Man"],policies=["quick","balanced","vertical","patient","late"],rows=[];let parity=0,checks=0;
 for(let i=0;i<n;i++){
  const q=lab.scenario("observed-leverage:"+seed+":"+i,true),scheme=schemes[i%6],v=lab.input(q,scheme),job={kind:"agent-snap",policy:policies[Math.floor(i/6)%5],timing:{processing:q.qbRating[1],recognition:q.qbRating[0]},diagnostics:true,readModel:"arrival-v1"};
  const x=worker.calculateSimulation(v,job),z=worker.calculateSimulation(v,{...job,coverageModel:"observed-leverage-v1"});
  if(baselineWorker){if(JSON.stringify(x)!==JSON.stringify(baselineWorker.calculateSimulation(v,job)))throw Error("Default parity");parity++;}
  for(const e of [x,z]){
   if(e.contactTime!==x.contactTime||!Number.isFinite(e.epa)||!Number.isFinite(e.gain))throw Error("Physics invariant");
   if(e.result==="INTERCEPTION"&&e.passContact?.kind!=="pick")throw Error("Invalid pick");
   if(e.result==="COMPLETE"&&Math.abs(e.completedAir+e.yac-e.gain)>.001)throw Error("Gain mismatch");
   checks++;
  }
  rows.push({scheme,policy:job.policy,baseline:x,candidate:z});
 }
 function stats(a,k){
  const v=a.map(r=>r[k]),p=v.filter(x=>Number.isFinite(x.intendedAir)),c=p.filter(x=>x.result==="COMPLETE");
  return {dropbacks:v.length,attempts:p.length,picks:p.filter(x=>x.result==="INTERCEPTION").length,completions:c.length,sacks:v.filter(x=>x.result==="SACK").length,epa:v.reduce((s,x)=>s+x.epa,0)/v.length,catchSeparation:c.length?c.reduce((s,x)=>s+x.separation,0)/c.length:null};
 }
 function summarize(a){const ds=a.map(r=>r.baseline.epa-r.candidate.epa),delta=ds.reduce((s,x)=>s+x,0)/ds.length,se=Math.sqrt(ds.reduce((s,x)=>s+(x-delta)**2,0)/(ds.length-1)/ds.length);return {baseline:stats(a,"baseline"),candidate:stats(a,"candidate"),defensiveEPA:{delta,approx95:[delta-1.96*se,delta+1.96*se]}};}
 return {schema:1,seed,scenarios:n,defaultParity:parity,physicalChecks:checks,...summarize(rows),byCoverage:Object.fromEntries(schemes.map(s=>[s,summarize(rows.filter(r=>r.scheme===s))])),deploy:false,limitations:["Synthetic holdout, balanced QB policies and coverages, no NFL tracking validation.","Offensive read selection may adapt to new coverage.","Approximate paired interval is descriptive; no multiple-comparison correction.","No live or worker default changes."]};
}
module.exports={runAudit};
if(require.main===module){const fs=require('node:fs'),path=require('node:path'),root=path.join(__dirname,'..'),worker=require('../engine/simulation-worker.js'),source=fs.readFileSync(path.join(root,'index.html'),'utf8'),lab=require('./diverse_physics_lab.cjs').createDiverseLab(source,worker,require('./physics_self_play.cjs').createLab);const prior=process.argv[4]?require(path.resolve(process.argv[4])):null;console.log(JSON.stringify(runAudit(lab,worker,prior,Number(process.argv[2]||99182),Number(process.argv[3]||60)),null,2));}
