'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const reasonNames={missing:'receiver unavailable',depth:'outside 0–10 yards',reach:'no modeled catch path',contest:'arrival separation below 2.5 yd',lane:'interception risk above 6%',odds:'catch forecast below 60%'};
for(const file of process.argv.slice(2)){
 const runs=JSON.parse(fs.readFileSync(file,'utf8')).runs, result={file,cases:0,withoutOutlet:0,otherAvailable:0,otherBy70:0,firstFailures:{},soleFailures:{},anyFailures:{},casesDetail:[]};
 const add=(o,k)=>o[k]=(o[k]??0)+1;
 for(const run of runs)for(const r of run.rows){
  result.cases++;
  if(r.firstViable!==null)continue;
  result.withoutOutlet++;
  const frames=r.decisionWindows.filter(w=>!w.unavailable);
  const other=frames.find(w=>w.otherSafe.length)?.dt??null;
  result.otherAvailable+=other!==null;result.otherBy70+=other!==null&&other<=.7;
  const causes={};
  for(const w of frames)for(const o of w.options){
   assert(o.blockers.length,'nonqualifying outlet case unexpectedly has a viable option');
   const first=o.blockers[0];assert(reasonNames[first],first);
   add(result.firstFailures,first);add(causes,first);
   o.blockers.forEach(reason=>add(result.anyFailures,reason));
   if(o.blockers.length===1)add(result.soleFailures,first);
  }
  result.casesDetail.push({day:r.day,snap:r.snap,concept:r.concept,cover:r.cover,receiver:r.index,caseSeed:r.seed,lateralStart:Number((r.receiver.x*r.side).toFixed(2)),firstFailures:causes,otherFirst:other});
 }
 console.log(JSON.stringify({reasonNames,...result},null,2));
}
