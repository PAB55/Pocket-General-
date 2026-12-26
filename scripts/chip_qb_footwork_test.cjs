'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),W=require('../engine/simulation-worker'),fixture=require('../data/diagnostics/qb-footwork-v1.json'),html=fs.readFileSync(require.resolve('../index.html'),'utf8'),worker=fs.readFileSync(require.resolve('../engine/simulation-worker'),'utf8'),ref=require('./live_run_reference.cjs')(html,worker);
const dt=1/60,d=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
let checks=0,maxAccel=0;
for(const c of fixture.cases){
 const base={...structuredClone(c.input),calledRun:null,protection:{slide:0,extra:0},protectionChanged:true,eyes:[],motionLog:[],hot:{}};
 for(const side of [0,-1,1]){
  const x={...structuredClone(base),passStyle:'chip',extended:!!side,ex:side?.45:0,side,scenarioInfo:{...base.scenarioInfo,playerRollout:true,smoothRollout:true}};
  const std=ref.liveReference({...structuredClone(x),passStyle:'standard'}),local=ref.liveReference(x),sim=W.calculateSimulation(x);
  assert.deepEqual(sim.sim,local.sim,'worker and root physical trajectory');
  let last=local.qb(0),previous={x:0,z:0};
  for(let i=1;i<=90;i++){
   const q=local.qb(i*dt);assert.deepEqual(q,std.qb(i*dt),'same bounded straight drop and rollout as standard');
   const v={x:(q.x-last.x)/dt,z:(q.z-last.z)/dt};
   if(i===1)assert(d(v,{x:0,z:0})<=.075001);
   if(!side||i*dt<=x.ex){maxAccel=Math.max(maxAccel,d(v,previous)/dt);assert(d(v,previous)/dt<=9.00001);}
   previous=v;last=q;
  }
  if(!side)assert(Math.abs(local.qb(2).z-local.qb(0).z+2.1)<1e-8);
  checks++;
 }
 const screen=ref.liveReference({...structuredClone(base),passStyle:'screen',extended:false,ex:0,side:0});
 // V214 separately validates the screen escort/rollout contact before
 // enabling its shared bounded drop. Both chip and screen now start from rest.
 assert(d(screen.qb(dt),screen.qb(0))/dt<=.075001);
}
assert.equal(checks,18);console.log({checks,maxAccel,chipStandardMotionExact:true,browserWorkerParity:true,screenSharedBoundedDrop:true});
