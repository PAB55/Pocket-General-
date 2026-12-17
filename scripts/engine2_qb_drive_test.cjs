'use strict';
const assert=require('node:assert/strict'),drive=require('../engine/engine2-qb-drive'),qb=require('../engine/engine2-qb-play'),timeline=require('../engine/engine2-timeline'),w=require('../engine/simulation-worker');
const event=(result,gain)=>({result,gain});
let d=drive.start();assert.equal(drive.describe(d),'1st & 10 · OWN 35');
d=drive.after(d,event('COMPLETE',4));assert.deepEqual([d.spot,d.down,d.need,d.plays],[39,2,6,1]);
d=drive.after(d,event('SACK',-7));assert.deepEqual([d.spot,d.down,d.need],[32,3,13]);
d=drive.after(d,event('COMPLETE',13));assert.deepEqual([d.spot,d.down,d.need],[45,1,10]);
d=drive.after(d,event('COMPLETE',50));assert.deepEqual([d.spot,d.down,d.need],[95,1,5]);
assert.equal(drive.after(d,event('COMPLETE',5)).ending,'TOUCHDOWN');
assert.equal(drive.after(d,event('INTERCEPTION',77)).ending,'INTERCEPTION');
let incomplete=drive.start();for(let i=0;i<4;i++)incomplete=drive.after(incomplete,event('INCOMPLETE',0));
assert.equal(incomplete.ending,'TURNOVER ON DOWNS');assert.equal(incomplete.spot,35);
assert.throws(()=>drive.after(incomplete,event('COMPLETE',10)));
assert.equal(drive.after({...drive.start(),spot:2},event('SACK',-3)).ending,'SAFETY');
const concepts=new Set(),coverages=new Set();let throws=0;
for(const spot of [35,79,97,99])for(let n=0;n<6;n++){
 const state={...drive.start(),spot,need:Math.min(10,100-spot),plays:n},input=drive.input(state,timeline.demoInput);
 assert.equal(input.s[3],spot);assert.equal(input.s[2],state.need);assert.equal(input.s[6].length,5);
 assert(input.s[6].every(route=>route.length>=2&&route.every(p=>p[1]<=106-spot)));
 concepts.add(input.s[0]);coverages.add(input.s[5]);
 const open=w.calculateSimulation(input,{kind:'render-timeline'}),shot=qb.select(.9,open.limit,1);
 assert(shot);
 for(const type of ['bullet','touch','lob']){
  const r=w.calculateSimulation(input,qb.pass(shot,type)),t=timeline.createPlayTimeline(r);
  const n=(shot.releaseTick+1)*44;
  assert.deepEqual(open.positions.slice(0,n),r.positions.slice(0,n));
  assert.equal(r.spot,spot);assert.equal(t.play.release,.9);assert(drive.after(state,t.play).plays===state.plays+1);throws++;
 }
}
assert.equal(concepts.size,6);assert.equal(coverages.size,4);
let game=drive.start();
for(let n=0;n<4;n++){
 const shape=drive.input(game,timeline.demoInput),open=w.calculateSimulation(shape,{kind:'render-timeline'}),end=w.calculateSimulation(shape,qb.expire(open.limit));
 assert.equal(end.play.release,null);game=drive.after(game,end.play);
}
assert.equal(game.ending,'TURNOVER ON DOWNS');
console.log({throws,concepts:[...concepts],coverages:[...coverages],exactVisibleTrajectory:true,firstDown:true,turnoverOnDowns:true,touchdown:true,interception:true,safety:true});
