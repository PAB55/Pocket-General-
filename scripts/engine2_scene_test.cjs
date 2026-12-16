'use strict';
const assert=require('node:assert/strict'),scene=require('../engine/engine2-scene.js'),api=require('../engine/engine2-timeline.js'),worker=require('../engine/simulation-worker.js'),gpu=require('../engine/gpu-sprites.js');
function verify(){
 const w=420,h=420;
 for(const mode of ['wide','qb'])for(const qz of [-9,-7,-5,-1])for(const spot of [1,40,99]){
  const c=scene.cameraFor(mode,qz,spot);
  for(const x of [-23,-3.083,0,3.083,23])for(const f of [0,.25,.5,.75,1]){
   const z=c.top-c.depth*f,p=scene.project(x,z,w,h,c),back=gpu.fieldWorldAt(p.x,p.y,w,h,spot+c.top,c.depth);
   assert(Math.abs(back.x-x)<1e-8);assert(Math.abs(back.yard-spot-z)<1e-8);
  }
  const labels=scene.yardLabels(c);assert(labels.every(l=>Number(l.value)>=10&&Number(l.value)<=50));
  if(mode==='qb'){const p=scene.project(0,qz,w,h,c);assert(p.y>h*.6&&p.y<h);}
 }
 const report=[];
 for(const direction of [0,-1,1]){
  const receipt=worker.calculateSimulation(api.demoInput(direction),{kind:'render-timeline'}),timeline=api.createTimeline(receipt),pose=timeline.createPose(),prior=timeline.createPose(),next=timeline.createPose(),motion=timeline.createPose();
  let ellipses=0,stack=0,turns=0,lines=0;
  const noop=()=>{},ctx={fillRect:noop,beginPath:noop,moveTo:noop,lineTo:noop,closePath:noop,fill:noop,stroke(){lines++},ellipse(...args){assert(args.every(Number.isFinite));ellipses++},save(){stack++},restore(){stack--},translate(...args){assert(args.every(Number.isFinite))},rotate(a){assert(Number.isFinite(a));turns++}};
  for(const at of [0,.5,1,Math.min(2,timeline.limit),timeline.limit]){
   assert.equal(scene.sampleMotion(timeline,at,pose,prior,next,motion),motion);assert(motion.every(Number.isFinite));
   for(const mode of ['wide','qb']){
    const c=scene.cameraFor(mode,pose[1],timeline.spot),before=ellipses,oldTurns=turns;
    scene.paintField(ctx,w,h,c);scene.paintPlayers(ctx,timeline,pose,motion,w,h,c);
    assert.equal(stack,0);assert(ellipses-before>=3);assert(ellipses-before<=66);assert.equal((ellipses-before)/3,turns-oldTurns);
   }
  }
  assert(lines>0);report.push({direction,ellipses,turns,lines});
 }
 return report;
}
module.exports=verify;if(require.main===module)console.log(verify());
