'use strict';
// Isolated, in-memory change to a scratch copy of the existing worker.
const fs=require('node:fs'),assert=require('node:assert/strict');
const file=require.resolve('../engine/simulation-worker.js');
const original=fs.readFileSync(file,'utf8'),input=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
const base=require(file);
const bound1='if(cleanWindow&&nearest>=4.65&&reach>.85&&elapsed<e.travel-DT&&e.height(elapsed+DT)>=1.05){';
const bound2='if(bestT>=DT&&bestReach<.90&&nextReach<=reach-.15){';
const count=(text,key)=>text.split(key).length-1;
assert.equal(count(original,bound1),1);assert.equal(count(original,bound2),1);
const changed=original.replace(bound1,bound1.replace('4.65','4.2')).replace(bound2,
 'if((bestT>=DT&&bestReach<.90&&nextReach<=reach-.15&&nearest>=4.65)||(bestT>=DT&&bestReach<=.85&&nextReach<=reach-.075&&e.height(elapsed+bestT)>=1.1&&e.height(elapsed+bestT)<=2.45)){');
const m={exports:{}};new Function('module',changed)(m);
const alt=m.exports;
const bins=[.72,.95,1.19,1.5,1.93],by={},examples=[];
for(const row of input)for(const at of bins)for(const roll of [false,true]){
 const i=roll?{...row.input,extended:true,side:1,ex:.48,scenarioInfo:{...row.input.scenarioInfo,playerRollout:true}}:row.input;
 const job={kind:'throw-probe',release:at,diagnostics:true};
 const a=base.calculateSimulation(i,job),b=alt.calculateSimulation(i,job);
 assert.equal(a.available,b.available);assert.equal(a.limit,b.limit);assert.equal(a.candidates.length,b.candidates.length);
 const key=(row.elite?'elite':'standard')+'/'+(roll?'rollout':'pocket');
 const s=by[key]??={n:0,controls:0,changedControls:0,changedOdds:0,changedPicks:0,changedContacts:0,changedOutcomes:0,netCompletions:0,retimed:0,reachedBetter:0,retimedToRoutine:0,newMisses:0};
 for(let j=0;j<a.candidates.length;j++){
  const x=a.candidates[j],y=b.candidates[j],d=x.diagnostics,h=d.actualAttempt,k=y.diagnostics.actualAttempt;
  assert.equal(x.receiver,y.receiver);assert.equal(x.type,y.type);assert.equal(x.offTarget,y.offTarget);
  s.n++;const control=d.releaseSeparation<3||d.pressure<2.5||d.targetDepth<0||d.targetDepth>18;
  if(control){s.controls++;s.changedControls+=JSON.stringify(x)!==JSON.stringify(y);}
  s.changedOdds+=x.catchChance!==y.catchChance||x.pickRisk!==y.pickRisk;
  s.changedPicks+=Number(x.result==='INTERCEPTION')!==Number(y.result==='INTERCEPTION');
  s.changedContacts+=JSON.stringify(x.contact)!==JSON.stringify(y.contact);
  if(h?.elapsed!==k?.elapsed){
   s.retimed++;if(h&&k){s.reachedBetter+=k.reach<h.reach;s.retimedToRoutine+=h.reach>.85&&k.reach<=.85;}
  }
  if(x.result!==y.result){
   s.changedOutcomes++;s.netCompletions+=Number(y.result==='COMPLETE')-Number(x.result==='COMPLETE');s.newMisses+=x.result==='COMPLETE'&&y.result!=='COMPLETE';
   if(examples.length<20)examples.push({key,id:row.id,concept:row.input.s[0],at,i:x.receiver,type:x.type,old:x.result,new:y.result,oldAttempt:h,newAttempt:k});
  }
 }
}
console.log(JSON.stringify({study:'Research only. Prospective geometry gate; no new roll or probabilities added.',by,examples},null,2));
