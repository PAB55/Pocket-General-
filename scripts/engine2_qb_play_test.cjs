'use strict';
const assert=require('node:assert/strict');
const control=require('../engine/engine2-qb-play'),api=require('../engine/engine2-timeline'),worker=require('../engine/simulation-worker');
assert.equal(control.select(.49,3,1),null);
assert.equal(control.select(3,3,1),null);
assert.equal(control.select(1,3,5),null);
assert.equal(control.select(1,3,-1),null);
assert.equal(control.pass(control.select(1,3,1),'other'),null);
assert.deepEqual(control.advance(0,null,200,3),{time:0,stamp:200});
assert.deepEqual(control.advance(0,200,800,3),{time:.05,stamp:800});
assert.deepEqual(control.advance(.49,200,800,.51),{time:.51,stamp:800});
let cases=0,frames=0,sacks=0,counts={};
for(const seed of [443011,445011,83]){
 const input=api.demoInput(0,seed),live=worker.calculateSimulation(input,{kind:'render-timeline'});
 const expire=worker.calculateSimulation(input,control.expire(live.limit));
 assert(['SACK','PLAY DEAD'].includes(expire.play.result)&&expire.play.release===null);
 assert.equal(expire.limit,live.limit);if(expire.play.result==='SACK')sacks++;
 for(const time of [.56,1.08,1.55]){
  const first=control.select(time,live.limit,0);if(!first)continue;
  const probe=worker.calculateSimulation(input,{kind:'throw-probe',release:first.releaseTick/60});
  for(let receiver=0;receiver<5;receiver++)for(const type of ['bullet','touch','lob']){
   const selected=control.select(time,live.limit,receiver),job=control.pass(selected,type),resolved=worker.calculateSimulation(input,job);
   assert.equal(resolved.play.release,selected.releaseTick/60);
   assert.equal(resolved.play.receiver,receiver);assert.equal(resolved.play.type,type);
   assert.equal(resolved.play.result,probe.candidates.find(v=>v.receiver===receiver&&v.type===type)?.result);
   const k=44*(selected.releaseTick+1),a=live.positions.slice(0,k),b=resolved.positions.slice(0,k);
   assert.deepEqual(b,a,'Resolution must keep the shown trajectory up to release');
   const replay=api.createPlayTimeline(resolved);
   assert(replay.limit>=resolved.play.release);
   frames+=selected.releaseTick+1;cases++;
   counts[resolved.play.result]=(counts[resolved.play.result]??0)+1;
  }
 }
}
assert(cases>=45&&sacks>0);
console.log({cases,frames,sacks,outcomes:counts,clockCapsStalls:true});
