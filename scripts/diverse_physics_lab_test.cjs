'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
function verify(source,worker,createLab,createMixedLab,createDiverseLab){
 const lab=createDiverseLab(source,worker,createLab),q=lab.scenario('diversity-test'),p=lab.scenario('diversity-test',true),v=lab.input(q,'Cover 3');
 assert.equal(JSON.stringify(q),JSON.stringify(lab.scenario('diversity-test')));assert(JSON.stringify(q.routes)!==JSON.stringify(p.routes));assert.equal(v.scenarioInfo.defensiveTraits.ru.length,4);assert.equal(v.scenarioInfo.defensiveTraits.cv.length,7);assert.equal(v.blockRatings.length,5);assert(v.campaign);assert(new Set(v.RECEIVERS.map(x=>x[5])).size>1);
 const mix=createMixedLab(source,worker,(s,w)=>createDiverseLab(s,w,createLab)),policies={offense:{},defense:{}},before=JSON.stringify(policies),res=mix.compareFrozen(policies,policies,17,8);assert.equal(res.offense.comparison.delta,0);assert.equal(res.defense.comparison.delta,0);assert.equal(JSON.stringify(policies),before);assert(!res.offense.gate.eligible&&!res.defense.gate.eligible);return {passed:true,deterministic:true,rosterVariety:true,disjointRoutes:true,pairedIdentity:true};
}
module.exports=verify;if(require.main===module){const root=path.join(__dirname,'..');console.log(verify(fs.readFileSync(path.join(root,'index.html'),'utf8'),require('../engine/simulation-worker.js'),require('./physics_self_play.cjs').createLab,require('./mixed_physics_self_play.cjs').createMixedLab,require('./diverse_physics_lab.cjs').createDiverseLab));}
