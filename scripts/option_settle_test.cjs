'use strict';
const fs=require('fs'),assert=require('assert/strict'),W=require('../engine/simulation-worker'),data=require('../data/diagnostics/option-settle-v1.json');
const browser=fs.readFileSync(require.resolve('../index.html'),'utf8'),worker=fs.readFileSync(require.resolve('../engine/simulation-worker.js'),'utf8');
const shared='if(scenarioInfo?.settleBrake!==false&&scenarioInfo?.optionSettleShadow!==false&&dist(p,target)<.13&&Math.hypot(p.vx,p.vz)<.65){settleReceiverStop(p,acc);return;}';
assert(browser.includes(shared)&&worker.includes(shared));
function metrics(r,i,at){
 const off=(i+1)*2,f=Math.round(at*r.hz),len=Math.floor(r.positions.length/44);let travel=0,reversals=0,prev=null;
 for(let k=f+1;k<len;k++){
  const x=r.positions[k*44+off]-r.positions[(k-1)*44+off],z=r.positions[k*44+off+1]-r.positions[(k-1)*44+off+1];
  travel+=Math.hypot(x,z);if(prev&&prev[0]*x+prev[1]*z<-.0001/(r.hz*r.hz))reversals++;prev=[x,z];
 }
 return {travel,reversals};
}
for(const c of data.cases){
 const job={kind:'render-timeline'},a=W.calculateSimulation({...c.input,scenarioInfo:{...c.input.scenarioInfo,optionSettleShadow:false}},job),b=W.calculateSimulation(c.input,job);
 assert.equal(a.limit,b.limit);assert.equal(a.contactTime,b.contactTime);assert.deepEqual(a.positions.slice(0,Math.round(c.arrive*60)*44),b.positions.slice(0,Math.round(c.arrive*60)*44));
 const pre=metrics(a,c.i,c.arrive),post=metrics(b,c.i,c.arrive);assert(pre.reversals>10&&post.reversals<=2&&post.travel<pre.travel*.2,{c:c.seed,pre,post});
 const no={...c.input,hot:{}};assert.deepEqual(W.calculateSimulation(no,job),W.calculateSimulation({...no,scenarioInfo:{...no.scenarioInfo,optionSettleShadow:false}},job));
 const disabled=W.calculateSimulation({...c.input,scenarioInfo:{...c.input.scenarioInfo,settleBrake:false}},job),both=W.calculateSimulation({...c.input,scenarioInfo:{...c.input.scenarioInfo,settleBrake:false,optionSettleShadow:false}},job);assert.deepEqual(disabled,both);
 console.log(c.seed,c.team,c.coverage,c.i,pre,post);
}
console.log('Four actual roster option hot routes, same pre-brake path, reduced real reversals, no non-option or disabled flag changes.');
