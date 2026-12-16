'use strict';
const assert=require('node:assert/strict');
const {experiment}=require('./individual_ball_contact_learning_audit.cjs');
const {collect}=require('./longitudinal_contact_learning_audit.cjs');
const lab={scenario:()=>({}),input:()=>({scenarioInfo:{defensiveTraits:{cv:[]}}})};
let comparisons=0;
function testCount(run,key,calculateSimulation){
 const worker={calculateSimulation};
 const same={calculateSimulation:(v,job)=>{comparisons++;return calculateSimulation(v,job);}};
 const drift={calculateSimulation:()=>({available:true,drifted:true})};
 assert.equal(run(lab,worker,null,1,3)[key],0);
 assert.equal(run(lab,worker,same,1,3)[key],3);
 assert.throws(()=>run(lab,worker,drift,1,3),/parity|drift/i);
}
testCount(experiment,'defaultParity',()=>({available:false}));
const opportunities=10,evidence=Array.from({length:opportunities},()=>({rusher:false,pickChance:.1,tipChance:.2}));
testCount(collect,'parity',(_,job)=>({available:true,candidates:[{opportunities,...(job.evidence?{evidence}:{})}]}));
assert.equal(comparisons,6);
console.log('Prior-worker receipts count comparisons only when they were actually run.');
