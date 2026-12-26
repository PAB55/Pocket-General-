'use strict';
const W=require('../engine/simulation-worker'),T=require('../engine/engine2-timeline'),assert=require('node:assert/strict');
let cases=0,maxGap=0;
for(const dir of [-1,1])for(const offset of [3,4])for(const seed of [560101,560102,560103]){
 const x=T.demoRunInput('INSIDE ZONE',dir,seed);x.calledRun={name:'DUO',dir,gap:1.3,width:1.5,read:.70,stretch:0,scheme:'double'};x.s[6][4][0]=[-dir*offset,-5];x.preState=null;
 const a=W.calculateSimulation(x),r=W.calculateSimulation(x,{kind:'render-timeline'}),q=i=>({x:r.positions[i*44],z:r.positions[i*44+1]});
 const mesh=[];for(let k=21;k<=51&&k/60<=a.limit;k++){const qb=q(k),rb=a.sim[k].rx[4],gap=Math.hypot(qb.x-rb.x,qb.z-rb.z);if(gap<=1.25)mesh.push({k,gap});}
 assert(mesh.length,'actual physical cross-face reach is required within existing deadline');const first=mesh[0];maxGap=Math.max(maxGap,first.gap);
 const e=W.calculateSimulation(x,{kind:'run',timeline:W.packSimulation(a),event:{i:-1,result:'HANDOFF',gain:0,score:0,end:first.k/60}});assert.equal(e.catchAt,first.k/60);assert.deepEqual(e.runFrames[0].runner,a.sim[first.k].rx[4]);assert.equal(e.result,'HANDOFF');cases++;
}
console.log({cases,maxGap,actualWorker:true,existingReachAndDeadline:true});
