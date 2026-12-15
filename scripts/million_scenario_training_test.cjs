'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
function verify(source,workerSource,reference,api,kit){
 const pilot=kit.buildPilot(api,19,2),t=kit.createTrainer(workerSource,reference,pilot),a=t.advance(t.fresh(7),1000),b=t.advance(t.fresh(7),400);t.advance(JSON.parse(JSON.stringify(b)),0);const resumed=t.advance(JSON.parse(JSON.stringify(b)),600);
 assert.equal(JSON.stringify(a),JSON.stringify(resumed));assert.equal(a.completed,1000);assert.equal(a.counts.run+a.counts.pass,1000);assert.equal(Object.values(a.outcomes).reduce((x,y)=>x+y,0),1000);assert(a.evaluations>=2000&&a.evaluations<=3000);
 assert.equal(Object.values(a.policies.offense).flatMap(Object.values).reduce((x,y)=>x+y.n,0),1000);
 assert.equal(Object.values(a.policies.defense).flatMap(Object.values).reduce((x,y)=>x+y.n,0),2000);
 return {passed:true,checkpointDeterministic:true,physicalPilot:pilot.physicalEvaluations,uniquePilotSituations:pilot.uniqueSituations};
}
module.exports=verify;if(require.main===module){const root=path.join(__dirname,'..'),s=fs.readFileSync(path.join(root,'index.html'),'utf8'),w=fs.readFileSync(path.join(root,'engine/simulation-worker.js'),'utf8'),api=require('./mixed_physics_self_play.cjs').createMixedLab(s,require('../engine/simulation-worker.js'),require('./physics_self_play.cjs').createLab);console.log(verify(s,w,JSON.parse(fs.readFileSync(path.join(root,'data/calibration/2026.json'),'utf8')).league,api,require('./million_scenario_training.cjs')));}
