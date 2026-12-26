'use strict';
const assert=require('assert/strict'),W=require('../engine/simulation-worker'),f=require('../data/diagnostics/short-rollout-hands-v1.json');
for(const c of f.cases){
 const x={...structuredClone(c.input),extended:true,ex:.5,side:c.side,calledRun:null,passStyle:'standard',scenarioInfo:{...c.input.scenarioInfo,playerRollout:true,smoothRollout:true}},job={kind:'throw-probe',release:c.release,diagnostics:true},a=W.calculateSimulation({...x,scenarioInfo:{...x.scenarioInfo,shortRolloutHandsPredictiveShadow:false}},job),b=W.calculateSimulation(x,job);
 const get=r=>r.candidates.find(v=>v.receiver===c.receiver&&v.type===c.type),v=get(a),w=get(b),receipt=r=>({result:r.result,contact:r.contact,catchChance:r.catchChance,pickRisk:r.pickRisk,attempt:r.diagnostics.actualAttempt,deadReason:r.diagnostics.deadReason});
 assert.deepEqual(receipt(v),c.expected.before);assert.deepEqual(receipt(w),c.expected.after);
 assert.equal(v.diagnostics.executionChance,w.diagnostics.executionChance);assert.equal(v.offTarget,w.offTarget);assert.equal(v.contact,w.contact);
 assert(w.diagnostics.actualAttempt.reach<v.diagnostics.actualAttempt.reach);assert(w.diagnostics.actualAttempt.elapsed-v.diagnostics.actualAttempt.elapsed<=2/60+1e-8);
 const y={...x,extended:false,side:0,ex:0};assert.deepEqual(W.calculateSimulation(y,job),W.calculateSimulation({...y,scenarioInfo:{...y.scenarioInfo,shortRolloutHandsPredictiveShadow:false}},job));
}
console.log('Six actual modeled roster short-rollout receipts, same placement and contact; four completions plus two unchanged incompletions.');
