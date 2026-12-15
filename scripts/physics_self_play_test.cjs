'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
function verify(source,worker,createLab){
 const lab=createLab(source,worker),q=lab.scenario('test:17',true),a=lab.play(q,'balanced','Cover 3'),b=lab.play(q,'balanced','Cover 3');assert.equal(JSON.stringify(a),JSON.stringify(b));assert(Number.isFinite(a.epa));assert.equal(a.epaMethod,'arcade');
 const run=lab.run(9,12,8),repeat=lab.run(9,12,8);assert.equal(JSON.stringify(run),JSON.stringify(repeat));assert.equal(run.evaluation.policyEvaluations,32);assert(!run.promotion.offense.eligible&&!run.promotion.defense.eligible);
 const good={n:300,delta:.2,lower95:.1},base={turnover:.03,sack:.06};assert(lab.gate(good,base,{turnover:.03,sack:.06},'offense').eligible);assert(!lab.gate({...good,lower95:-.01},base,base,'offense').eligible);assert(!lab.gate(good,base,{turnover:.08,sack:.06},'offense').eligible);
 assert(!lab.gate(good,base,{turnover:0,sack:.06},'defense').eligible);
 return {passed:true,deterministic:true,gateChecks:true,heldOut:run.evaluation.pairedScenarios};
}
module.exports=verify;
if(require.main===module){const root=path.join(__dirname,'..');console.log(verify(fs.readFileSync(path.join(root,'index.html'),'utf8'),require('../engine/simulation-worker.js'),require('./physics_self_play.cjs').createLab));}
