'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const snap=source.match(/^function snap\(\)\{[^]*?^\}/m)?.[0];
assert(snap);
const setup=new Function('shift','allowed','now',`
 let phase='pre',preShift=shift,preState,sim,limit,contactTime,request,live=0,rebuild=0,settled=0,visualAt;
 const eliteMode=()=>false,protection={extra:allowed?0:1},canProtect=()=>false,motionLog=[];
 const performance={now:()=>now},window={PGPerf:{markSnap(){}}},document={querySelectorAll:()=>[]},$=()=>({});
 const adjustButtons=()=>{},actions=()=>{},msg=()=>{},unlockArcadeAudio=()=>{};
 const settlePreShift=()=>{settled++;};
 const preShiftView=at=>{visualAt=at;return {exactAt:at};};
 const buildSim=()=>{rebuild++;sim='fallback';limit=4;contactTime=4;};
 const startPhysicsAction=(kind,event,fallback,commit)=>{request={kind,event,fallback,commit};};
 const startLiveSnap=()=>{live++;phase='live';};
 ${snap}
 return {snap,state:()=>({phase,preState,preShift,sim,limit,contactTime,request,live,rebuild,settled,visualAt})};
`);
const at=780,shift={started:100,duration:1950,ready:{sim:'fully settled'}};
const slow=setup(shift,true,at);slow.snap();const pending=slow.state();
assert.equal(pending.phase,'snapping');assert.equal(pending.request.kind,'trajectory');
assert.deepEqual(pending.preState,{exactAt:at});assert.equal(pending.visualAt,at);
assert.equal(pending.rebuild,0);assert.equal(pending.live,0);
slow.snap();assert.equal(slow.state().request,pending.request,'Second tap must not start another job');
pending.request.commit({sim:'worker',limit:5,contactTime:5});
assert.equal(slow.state().phase,'live');assert.equal(slow.state().sim,'worker');assert.equal(slow.state().live,1);
const fallback=setup(shift,true,at);fallback.snap();const f=fallback.state();f.request.commit(f.request.fallback());
assert.equal(fallback.state().sim,'fallback');assert.equal(fallback.state().rebuild,1);assert.equal(fallback.state().live,1);
for(const ready of [null,shift]){
 const readySnap=setup(ready,true,2300);readySnap.snap();
 assert.equal(readySnap.state().settled,1);assert.equal(readySnap.state().live,1);assert.equal(readySnap.state().request,undefined);
}
const invalid=setup(shift,false,at);invalid.snap();assert.equal(invalid.state().phase,'pre');assert.equal(invalid.state().request,undefined);
console.log({midShiftWorker:true,doubleTapBlocked:true,synchronousFallback:true,settledFastPath:true,illegalSnapBlocked:true});
