'use strict';
const assert=require('node:assert/strict'),W=require('../engine/simulation-worker'),T=require('../engine/engine2-timeline');
const DT=1/60;let cases=0,rolls=0,maxInitial=0,maxDropAccel=0,maxVerticalJump=0;
const q=(r,i)=>({x:r.positions[i*44],z:r.positions[i*44+1]});
const v=(a,b)=>({x:(a.x-b.x)/DT,z:(a.z-b.z)/DT});
for(const seed of [551701,551702,551703,551704]){
 const base=T.demoInput(0,seed);base.passStyle='standard';base.calledRun=null;base.extended=false;
 const a=W.calculateSimulation(base,{kind:'render-timeline'}),p=q(a,0),first=q(a,1);
 maxInitial=Math.max(maxInitial,Math.hypot(...Object.values(v(first,p))));
 assert(Math.abs(v(first,p).z)<=.08,'stationary QB accelerates after snap');
 for(let k=2;k<Math.floor(a.limit*60);k++){const x=v(q(a,k),q(a,k-1)),y=v(q(a,k-1),q(a,k-2));maxDropAccel=Math.max(maxDropAccel,Math.hypot(x.x-y.x,x.z-y.z)*60);}
 assert(maxDropAccel<=9.02);assert(Math.abs(q(a,Math.min(Math.floor(a.limit*60)-1,90)).z+7.1)<1e-5,'same intended drop depth');
 for(const [ex,side] of [[.55,-1],[.55,1],[1.05,-1],[1.05,1],[.55,0]]){const x={...structuredClone(base),extended:true,ex,side,scenarioInfo:{...base.scenarioInfo,playerRollout:true,smoothRollout:true,smoothStepUp:true}},r=W.calculateSimulation(x,{kind:'render-timeline'}),k=Math.round(ex*60);
  assert(r.positions.length/44>k+2,'actual move remains live');
  const before=v(q(r,k),q(r,k-1)),after=v(q(r,k+1),q(r,k));assert.deepEqual(q(r,k),q(a,k));
  const jump=Math.abs(after.z-before.z);maxVerticalJump=Math.max(maxVerticalJump,jump);assert(jump<=9*DT+.001,'preserve and brake incoming vertical velocity');if(side)assert((q(r,k+1).x-q(r,k).x)*side>0);
  rolls++;
 }
 cases++;
}
console.log({cases,rolls,maxInitial,maxDropAccel,maxVerticalJump,actualWorker:true});
