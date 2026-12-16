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
 // Run the real sprite batch over the same scene with a mocked WebGL API.
 const calls={draws:[],vertices:[]},noop=()=>{},gl=new Proxy({TRIANGLES:4,TRIANGLE_STRIP:5,getShaderParameter:()=>true,getProgramParameter:()=>true,isContextLost:()=>false,getAttribLocation:(_,n)=>({aPos:0,aUV:1,aColor:2,aPoint:0})[n],getUniformLocation:(_,n)=>n,bufferData:(t,d)=>{calls.vertices=Array.from(d)},drawArrays:(t,s,n)=>calls.draws.push([t,n])},{get:(o,k)=>k in o?o[k]:typeof k==='string'&&k.toUpperCase()===k?1:noop});
 const canvas={width:840,height:840,getContext:()=>gl,addEventListener:noop},doc={createElement:()=>({width:0,height:0,getContext:()=>({fillRect:noop,fillText:noop,beginPath:noop,arc:noop,fill:noop})})};
 const batch=gpu.createSpriteBatch(canvas,doc);
 const t=api.createTimeline(worker.calculateSimulation(api.demoInput(1),{kind:'render-timeline'})),p=t.createPose(),a=t.createPose(),b=t.createPose(),v=t.createPose();
 for(const at of [0,.7,1.6,2,Math.min(3,t.limit)]){
  scene.sampleMotion(t,at,p,a,b,v);const c=scene.cameraFor('qb',p[1],t.spot);
  assert(batch.begin(840,840,w,h));assert(batch.setField({top:c.spot+c.top,depth:c.depth,los:c.spot,first:c.spot+8}));
  for(const l of scene.yardLabels(c)){const q=scene.project(-18,l.z,w,h,c);batch.fieldText(l.value,q.x,q.y,26*q.scale,11*q.scale);}
  scene.paintPlayers(batch.ctx,t,p,v,w,h,c);assert(batch.flush());
  assert.equal(batch.stats.fieldDraws,1);assert.equal(batch.stats.drawCalls,1);assert(calls.vertices.every(Number.isFinite));assert.equal(calls.draws.at(-1)[1],batch.stats.quads*6);assert.equal(calls.draws.at(-2)[0],5);
 }
 return report;
}
module.exports=verify;if(require.main===module)console.log(verify());
