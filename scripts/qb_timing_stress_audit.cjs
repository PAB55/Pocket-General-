'use strict';
// Paired shadow-only QB timing stress audit. No training or production mutation.
const fs=require('node:fs'),path=require('node:path');
const DEF=['Cover 1','Cover 2','Cover 3','Cover 4','Cover 0 blitz','Cover 2 Man'];
const STYLES=['quick','balanced','vertical','patient','late','hold'];
const mean=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null;
function summarize(rows){
 const n=rows.length,attempts=rows.filter(e=>['COMPLETE','INCOMPLETE','INTERCEPTION'].includes(e.result)),complete=attempts.filter(e=>e.result==='COMPLETE');
 return {n,attempts:attempts.length,sack:mean(rows.map(e=>Number(e.result==='SACK'))),completion:mean(attempts.map(e=>Number(e.result==='COMPLETE'))),interception:mean(attempts.map(e=>Number(e.result==='INTERCEPTION'))),completeGain:mean(complete.map(e=>e.gain)),epa:mean(rows.map(e=>e.epa)),release:mean(rows.filter(e=>Number.isFinite(e.release)).map(e=>e.release)),contact:mean(rows.filter(e=>Number.isFinite(e.contactTime)).map(e=>e.contactTime)),dead:rows.filter(e=>e.result==='PLAY DEAD').length};
}
function audit(lab,reference,seed=86101,perCoverage=8){
 if(!Number.isSafeInteger(seed)||!Number.isInteger(perCoverage)||perCoverage<2||perCoverage>100||!Number.isFinite(reference?.sack))throw Error('Invalid audit configuration');
 const groups={},all=Object.fromEntries(STYLES.map(s=>[s,[]]));let identicalContact=0,contactPairs=0;
 for(const d of DEF){
  const rows=Object.fromEntries(STYLES.map(s=>[s,[]]));
  for(let i=0;i<perCoverage;i++){
   const q=lab.scenario('timing-stress:'+seed+':'+d+':'+i,true);
   const paired=STYLES.map(s=>lab.play(q,s,d));
   if(paired.some(e=>!Number.isFinite(e.epa)||!Number.isFinite(e.gain)))throw Error('Invalid physical result');
   if(paired.every(e=>Number.isFinite(e.contactTime))){contactPairs++;if(paired.every(e=>e.contactTime===paired[0].contactTime))identicalContact++;}
   paired.forEach((e,j)=>{rows[STYLES[j]].push(e);all[STYLES[j]].push(e);});
  }
  groups[d]=Object.fromEntries(STYLES.map(s=>[s,summarize(rows[s])]));
 }
 const profiles=Object.fromEntries(STYLES.map(s=>[s,summarize(all[s])]));
 const quick=profiles.quick,hold=profiles.hold,balanced=profiles.balanced;
 const checks={samePocket:contactPairs>0&&identicalContact===contactPairs,stressProducesSacks:hold.sack>quick.sack,baselineSackExposure:balanced.sack>0,allSchemes:DEF.every(d=>groups[d].hold.n===perCoverage)};
 return {schema:1,scope:'held-out synthetic physical QB timing stress; equal coverage sampling, not representative NFL frequencies; shadow only',seed,uniqueSituations:DEF.length*perCoverage,physicalEvaluations:DEF.length*perCoverage*STYLES.length,reference:{sack:reference.sack,completion:reference.completion,interception:reference.interception,completeGain:reference.complete_gain},profiles,groups,contactPairs,identicalContact,checks,deploy:false};
}
module.exports={audit,summarize};
if(require.main===module){
 const root=path.join(__dirname,'..'),source=fs.readFileSync(path.join(root,'index.html'),'utf8'),worker=require('../engine/simulation-worker.js'),lab=require('./diverse_physics_lab.cjs').createDiverseLab(source,worker,require('./physics_self_play.cjs').createLab),reference=JSON.parse(fs.readFileSync(path.join(root,'data/calibration/2026.json'),'utf8')).league;
 console.log(JSON.stringify(audit(lab,reference,Number(process.argv[2]||86101),Number(process.argv[3]||8)),null,2));
}
