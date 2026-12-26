'use strict';
const assert=require('node:assert/strict'),W=require('../engine/simulation-worker'),T=require('../engine/engine2-timeline');
let actual=0,suppressed=0;
for(const name of ['INSIDE ZONE','OUTSIDE ZONE','POWER','COUNTER'])for(const direction of [-1,1])for(const seed of [439181,317467054,560183]){
 const x=T.demoRunInput(name,direction,seed),a=W.calculateSimulation(x),clip=W.calculateSimulation(x,{kind:'render-timeline'}),q=i=>({x:clip.positions[i*44],z:clip.positions[i*44+1]}),mesh=Array.from({length:31},(_,i)=>i+21).find(i=>i/60<=a.limit&&Math.hypot(q(i).x-a.sim[i].rx[4].x,q(i).z-a.sim[i].rx[4].z)<=1.25);if(!mesh)continue;
 const event={i:-1,result:'HANDOFF',gain:0,score:0,end:mesh/60,captureRunContacts:true},e=W.calculateSimulation(x,{kind:'run',timeline:W.packSimulation(a),event});
 assert(e.contactIntegration);assert.equal(e.contactIntegration.incompatible,0);assert.equal(e.contactIntegration.unresolved,0);
 if(e.contactIntegration.detachedLocks){suppressed+=e.contactIntegration.detachedLocks;assert(e.contactIntegration.maxDetachedGap>=1.7);}
 for(let k=0;k<e.runContactFrames.length;k++){const f=e.runFrames[k];if(!f)continue;for(const [i,j] of e.runContactFrames[k]){const b=[...f.rx,...f.ol][i],d=[...f.cv,...f.ru][j];assert(Math.hypot(b.x-d.x,b.z-d.z)<1.7+1e-8);}}
 actual++;
}
assert(actual>=20);assert(suppressed>0,'exercise detached intent in actual running source');console.log({actual,suppressed});
