'use strict';
// Confirm the released default is the same tested narrow shadow,
// with an internal explicit false only for matched regression comparison.
const fs=require('fs'),path=require('path'),assert=require('node:assert/strict'),root=path.resolve(__dirname,'..');
const B=require(process.argv[2]),S=require(process.argv[3]),W=require(root+'/engine/simulation-worker'),lab=require('./diverse_physics_lab.cjs').createDiverseLab(fs.readFileSync(root+'/index.html','utf8'),W,require('./physics_self_play.cjs').createLab);
const covers=['Cover 1','Cover 2','Cover 3','Cover 4','Cover 0 blitz','Cover 2 Man'];
let cases=0,options=0;const check=(x,job)=>{const sc=x.scenarioInfo,off={...x,scenarioInfo:{...sc,deepRolloutHandsShadow:false}},on={...x,scenarioInfo:{...sc,deepRolloutHandsShadow:true}},expected=S.calculateSimulation(on,job),actual=W.calculateSimulation(x,job);assert.deepEqual(actual,expected,'default != shadow');assert.deepEqual(W.calculateSimulation(off,job),B.calculateSimulation(x,job),'explicit control != V68');cases++;options+=actual.candidates.length;return actual;};
const captured=JSON.parse(fs.readFileSync(process.argv[4],'utf8')).find(r=>r.kind==='rollout');
const actual=check(captured.auditInput,{kind:'throw-probe',release:captured.record.release,diagnostics:true}).candidates.find(c=>c.receiver===captured.action.i&&c.type===captured.action.type);
assert.equal(actual.result,'COMPLETE');assert(Math.abs(actual.diagnostics.actualAttempt.reach-.8042037722563283)<1e-9);
for(let j=0;j<12;j++){
 const q=lab.scenario('deep-roll-default-parity-20261223:'+j,true);
 for(const dir of [-1,0,1]){
  const x=lab.input(q,covers[j%6]);if(dir){x.extended=true;x.side=dir;x.ex=.55+(j%3)*.2;x.scenarioInfo.playerRollout=true;x.scenarioInfo.smoothRollout=true;}
  for(const release of [1.45,2.1])check(x,{kind:'throw-probe',release,diagnostics:true});
 }
}
console.log(JSON.stringify({cases,options,actualTarget:'COMPLETE',actualReach:actual.diagnostics.actualAttempt.reach},null,2));
