'use strict';
const assert=require('node:assert/strict'),fs=require('fs'),W=require('../engine/simulation-worker'),data=require('../data/diagnostics/yac-support-lanes-v1.json');
for(const source of ['../index.html','../engine/simulation-worker.js']){
 const s=fs.readFileSync(require.resolve(source),'utf8');assert(s.includes('scenarioInfo?.yacLaneShadow!==false')&&s.includes('yacLanes.slots[i]'));
}
function measure(r){
 const n=r.positions.length/44,start=Math.ceil(r.play.arrival*r.hz-1e-6),p=r.positions;let overlap=0,deep=0,pairs=0;
 for(let k=start;k<n;k++)for(let i=1;i<11;i++)for(let j=i+1;j<11;j++){
  const a=k*44+i*2,b=k*44+j*2,g=Math.hypot(p[a]-p[b],p[a+1]-p[b+1]);pairs++;overlap+=+(g<.72);deep+=+(g<.5);
 }
 return {overlap,deep,pairs};
}
for(const c of data.cases){
 const a=W.calculateSimulation({...c.input,scenarioInfo:{...c.input.scenarioInfo,yacLaneShadow:false}},c.job),b=W.calculateSimulation(c.input,c.job);
 assert.equal(a.contactTime,b.contactTime);assert.deepEqual(a.play,b.play);assert.deepEqual(b.play,c.play);assert.equal(a.limit,b.limit);
 const start=Math.ceil(a.play.arrival*a.hz-1e-6);assert.deepEqual(a.positions.slice(0,start*44),b.positions.slice(0,start*44));assert.deepEqual(a.ball.slice(0,start*3),b.ball.slice(0,start*3));
 const x=measure(a),y=measure(b);assert.deepEqual(x,{overlap:c.old.offOverlap,deep:c.old.offDeep,pairs:c.old.offN});assert.deepEqual(y,{overlap:c.new.offOverlap,deep:c.new.offDeep,pairs:c.new.offN});
 assert(y.overlap<x.overlap&&y.deep<=x.deep);const disabled={...c.input,scenarioInfo:{...c.input.scenarioInfo,lineSpacingShadow:false}},both={...disabled,scenarioInfo:{...disabled.scenarioInfo,yacLaneShadow:false}};assert.deepEqual(W.calculateSimulation(disabled,c.job),W.calculateSimulation(both,c.job));
 console.log(c.seed,c.team,c.scheme,c.job.type,x,y,b.play.gain);
}
console.log('Actual modeled YAC lanes: four paired outcomes and timing exactly preserved; no new deep overlaps; pre-catch frames exact; spacing-off fallback unchanged.');
