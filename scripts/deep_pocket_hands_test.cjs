'use strict';
const assert=require('assert/strict'),W=require('../engine/simulation-worker'),f=require('../data/diagnostics/deep-pocket-hands-v1.json');
for(const c of f.cases){
 const x={...structuredClone(c.input),extended:false,ex:0,side:0,calledRun:null,passStyle:'standard'},job={kind:'throw-probe',release:c.release,diagnostics:true},a=W.calculateSimulation({...x,scenarioInfo:{...x.scenarioInfo,deepPocketHandsShadow:false}},job),b=W.calculateSimulation(x,job);
 const get=r=>r.candidates.find(v=>v.receiver===c.receiver&&v.type===c.type),v=get(a),w=get(b),receipt=r=>({result:r.result,contact:r.contact,catchChance:r.catchChance,pickRisk:r.pickRisk,attempt:r.diagnostics.actualAttempt,deadReason:r.diagnostics.deadReason});
 assert.deepEqual(receipt(v),c.expected.before);assert.deepEqual(receipt(w),c.expected.after);
 assert.equal(v.diagnostics.executionChance,w.diagnostics.executionChance);assert.equal(v.offTarget,w.offTarget);assert.equal(v.contact,w.contact);
 assert(w.diagnostics.actualAttempt.reach<v.diagnostics.actualAttempt.reach);assert(w.diagnostics.actualAttempt.elapsed-v.diagnostics.actualAttempt.elapsed<=3/60+1e-8);
 for(const side of [-1,1]){const y={...x,extended:true,ex:.5,side,scenarioInfo:{...x.scenarioInfo,playerRollout:true,smoothRollout:true}};assert.deepEqual(W.calculateSimulation(y,job),W.calculateSimulation({...y,scenarioInfo:{...y.scenarioInfo,deepPocketHandsShadow:false}},job));}
}
console.log('Four actual modeled roster deep-pocket receipts; later closer actual hands, same rollout and placement, two completions plus two unchanged outcomes.');
