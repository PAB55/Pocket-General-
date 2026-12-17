'use strict';
const assert=require('node:assert/strict');
const qb=require('../engine/engine2-qb-play'),api=require('../engine/engine2-timeline'),drive=require('../engine/engine2-qb-drive'),worker=require('../engine/simulation-worker');
const roster=['QB','RUSH','OL','COVER'].map(role=>({role}));
const cue=(now,previous)=>qb.pressure(roster,now,previous,.12);
const clear={level:'clear',lane:null,rusher:null};
assert.deepEqual(cue([0,0,3.5,1,9,9,0,0],[0,0,4.5,1,9,9,0,0]),{level:'closing',lane:'right',rusher:1});
assert.deepEqual(cue([0,0,-1.6,1,9,9,0,0],[0,0,-2.7,1,9,9,0,0]),{level:'pressure',lane:'left',rusher:1});
assert.deepEqual(cue([0,0,0,1.9,9,9,0,0],[0,0,0,2,9,9,0,0]),{level:'pressure',lane:'middle',rusher:1});
assert.deepEqual(cue([0,0,0,3,0,2,0,0],[0,0,0,4,0,2,0,0]),clear,'A lineman between the QB and rusher screens the threat');
assert.deepEqual(cue([0,0,4,0,8,8,0,0],[0,0,3.7,0,8,8,0,0]),clear,'A defender moving away is not closing');
let cases=0,frames=0,contactWarned=0,levels={},lanes=new Set(),rolls=0;
for(let n=0;n<6;n++){
 const state={...drive.start(),plays:n};
 const input=drive.input(state,api.demoInput);
 for(const dir of [null,-1,0,1]){
  const job={kind:'render-timeline',...(dir===null?{}:{escape:{tick:60,direction:dir}})};
  const raw=worker.calculateSimulation(input,job),view=api.createTimeline(raw),now=view.createPose(),prior=view.createPose();
  function sample(at){
   const past=Math.max(0,at-.12);
   view.sampleInto(at,now);view.sampleInto(past,prior);
   return qb.pressure(view.entities,now,prior,at-past);
  }
  assert.deepEqual(sample(.3),clear);
  for(let i=1;i<=Math.floor(view.limit*60);i++){
   const at=i/60,read=sample(at);frames++;levels[read.level]=(levels[read.level]||0)+1;
   if(read.level!=='clear'){lanes.add(read.lane);assert.equal(view.entities[read.rusher].role,'RUSH');}
  }
  if(view.contactTime!==null){
   const cue=sample(view.contactTime);
   assert.equal(cue.level,'pressure','An actual sack should have an immediate rush cue');
   contactWarned++;
  }
  if(dir)rolls++;
  cases++;
 }
}
assert.equal(lanes.size,3);
assert(levels.clear>0&&levels.closing>0&&levels.pressure>0&&contactWarned>=20);
console.log({cases,frames,contactWarned,levels,lanes:[...lanes],rolls});
