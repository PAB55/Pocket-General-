'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..'),worker=require('../engine/simulation-worker.js');
const {createLab}=require('./physics_self_play.cjs'),{createDiverseLab}=require('./diverse_physics_lab.cjs');
const lab=createDiverseLab(fs.readFileSync(path.join(root,'index.html'),'utf8'),worker,createLab);
const results=[];
for(let i=0;i<35;i++){
 const q=lab.scenario('lane-fixed-v1-15f0:'+i,true);q.spot=18+i%32;
 for(const cover of ['Cover 3','Cover 2']){
  const v=lab.input(q,cover);v.difficulty=1.13;v.campaign=false;v.practiceCoverThree=true;
  const job={kind:'throw-probe',release:i%2?1.95:2.55,diagnostics:true};
  const a=worker.calculateSimulation(v,job),b=worker.calculateSimulation({...v,cover3FlightPreview:true},job);
  assert.equal(b.available,a.available);assert.equal(b.candidates.length,a.candidates.length);
  if(cover==='Cover 2')assert.deepEqual(a,b);
  else for(const [k,x] of a.candidates.entries()){
   const y=b.candidates[k];if(x.result!==y.result)results.push({i,k,type:x.type,target:x.receiver,old:x.result,new:y.result,depth:x.diagnostics.targetDepth});
   if(x.diagnostics.targetDepth<30)assert.deepEqual(x,y);
  }
  assert.deepEqual(a,worker.calculateSimulation({...v,cover3FlightPreview:true,practiceCoverThree:false},job));
  assert.deepEqual(worker.calculateSimulation({...v,campaign:true},job),worker.calculateSimulation({...v,campaign:true,cover3FlightPreview:true},job));
 }
}
assert(results.length&&results.some(v=>v.old==='COMPLETE'&&v.new==='INCOMPLETE'),results);
console.log(JSON.stringify({changed:results.length,sample:results[0]}));
