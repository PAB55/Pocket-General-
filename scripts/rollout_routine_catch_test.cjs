'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {fixture}=require('./open_pocket_audit.cjs'),{withoutIntermediateRollout,pocketOnly}=require('./routine_catch_test.cjs');
// Isolate the older wide-open retiming rule from the separate short-rollout gate.
const source=withoutIntermediateRollout(fs.readFileSync(path.join(__dirname,'../engine/simulation-worker.js'),'utf8'));
const load=s=>{const m={exports:{}};new Function('module',s)(m);return m.exports;};
const old=load(pocketOnly(source)),next=load(source);
assert.notEqual(pocketOnly(source),source);
function run(seed){
 const r={seed,attempts:0,controls:0,controlChanges:0,manualThrows:0,sacksEarlier:0,eligibleAttempts:0,retimed:0,closer:0,oldCmp:0,newCmp:0,gains:0,losses:0,oldInt:0,newInt:0,oldOffTarget:0,newOffTarget:0,changedOdds:0};
 for(let i=0;i<48;i++){
  const base=fixture(i,seed),side=i%2?1:-1,ex=[.62,.87,1.15][i%3];
  if(i%11===0)base.s[3]=9;
  if(i%7===0)base.RECEIVERS[1][2]=65;
  const manual={...base,extended:true,ex,side,scenarioInfo:{...base.scenarioInfo,playerRollout:true}};
  const control=i%3===0?base:i%3===1?{...manual,side:0}:{...manual,scenarioInfo:{...base.scenarioInfo}};
  for(const [input,at] of [[control,ex+.58],...[.16,.47,.83,1.3].map(dt=>[manual,ex+dt])]){
   const job={kind:'throw-probe',release:at,diagnostics:true};
   const a=old.calculateSimulation(input,job),b=next.calculateSimulation(input,job);
   assert.equal(a.contactTime,b.contactTime);assert.equal(a.limit,b.limit);
   if(!a.available){r.sacksEarlier++;continue;}
   for(let j=0;j<a.candidates.length;j++){
    const x=a.candidates[j],y=b.candidates[j],d=x.diagnostics,m=d.actualAttempt,n=y.diagnostics.actualAttempt;
    r.attempts++;r.oldCmp+=x.result==='COMPLETE';r.newCmp+=y.result==='COMPLETE';
    r.oldInt+=x.result==='INTERCEPTION';r.newInt+=y.result==='INTERCEPTION';
    r.oldOffTarget+=x.offTarget;r.newOffTarget+=y.offTarget;
    assert.equal(d.executionChance,y.diagnostics.executionChance);assert.equal(x.offTarget,y.offTarget);
    assert.equal(d.targetDepth,y.diagnostics.targetDepth);assert.equal(d.travel,y.diagnostics.travel);
    const gate=input===manual&& d.pressure>=2.5&&d.releaseSeparation>=3&&d.targetDepth>=0&&d.targetDepth<=18;
    if(input!==manual){r.controls++;if(JSON.stringify(x)!==JSON.stringify(y))r.controlChanges++;}
    else r.manualThrows++;
    if(!gate)assert.deepEqual(x,y);
    if(!gate||x.offTarget||!m||m.separation<=3.75)assert.deepEqual([x.result,x.contact,m],[y.result,y.contact,n]);
    if(gate&&m&&!x.offTarget)r.eligibleAttempts++;
    if(x.catchChance!==y.catchChance){assert(gate);r.changedOdds++;}
    if(m?.elapsed!==n?.elapsed){
     assert(gate&&m&&n&&n.elapsed>m.elapsed&&n.elapsed-m.elapsed<=.05+1e-8);
     r.retimed++;r.closer+=n.reach<m.reach;
    }
    if(x.result!==y.result){assert(gate&&!x.offTarget);r.gains+=y.result==='COMPLETE';r.losses+=x.result==='COMPLETE';}
   }
  }
 }
 assert.equal(r.oldInt,r.newInt);assert.equal(r.oldOffTarget,r.newOffTarget);assert.equal(r.controlChanges,0);
 return r;
}
if(require.main===module){
 const results=[230195,451127,671369].map(run);
 console.log(JSON.stringify({scope:'Paired manual-rollout throw matrix with pocket, step-up and CPU-style controls; synthetic, not NFL calibration.',results},null,2));
 assert(results.every(r=>r.retimed>=8&&r.closer===r.retimed&&r.gains>=r.losses));
 assert(results.reduce((a,r)=>a+r.gains-r.losses,0)>3);
}
module.exports={run};
