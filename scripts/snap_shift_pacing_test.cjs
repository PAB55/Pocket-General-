'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const snap=source.match(/^function snap\(\)\{[^]*?^\}/m)?.[0];
const same=source.match(/^function sameSnapAlignment\(a,b\)\{[^]*?^\}/m)?.[0];
const capture=source.match(/^function captureShiftPresentation\(a,now,shown\)\{[^]*?^\}/m)?.[0];
assert(snap&&same&&capture);
const setup=new Function('shift','allowed','now','still','motion','momentum',`
 let phase='pre',preShift=shift?structuredClone(shift):null,preState,sim,limit,contactTime,request,live=0,rebuild=0,settled=0,visualAt,snapShiftReceipt=null,calledRun=null,shiftPresentation=null,scenarioInfo=null;
 const frame=Object.fromEntries(['rx','cv','ru','ol'].map(k=>[k,[{x:1,z:2}]]));sim=[frame];
 const eliteMode=()=>false,hasCoachControls=()=>false,engine2DriveSession=()=>false,protection={extra:allowed?0:1},canProtect=()=>false,motionLog=motion?[1]:[],s=[,,,,,,[[[0,0]]]],settledLegal=()=>true;
 const performance={now:()=>now},window={PGPerf:{markSnap(){}}},document={querySelectorAll:()=>[]},$=()=>({});
 const adjustButtons=()=>{},actions=()=>{},msg=()=>{},unlockArcadeAudio=()=>{};
 const settlePreShift=()=>{settled++;};
 const preShiftView=at=>{visualAt=at;return still?structuredClone(frame):{...frame,cv:[{x:1.01,z:2}],exactAt:at};};
 const cl=(x,a,b)=>Math.max(a,Math.min(b,x)),copyFrame=structuredClone,visualQB=()=>({x:0,z:-4});
 const SHIFT_POSE_TAIL=1;
 ${source.split('\n').find(x=>x.startsWith('function shiftPoseTime('))}
 ${capture}
 const directSnapShiftReceipt=()=>momentum?{schema:1}:null;
 const buildSim=()=>{rebuild++;sim='fallback';limit=4;contactTime=4;};
 const startPhysicsAction=(kind,event,fallback,commit)=>{request={kind,event,fallback,commit};};
 const startLiveSnap=()=>{live++;phase='live';};
 ${same}
 ${snap}
 return {snap,state:()=>({phase,preState,preShift,sim,limit,contactTime,request,live,rebuild,settled,visualAt,shiftPresentation})};
`);
const at=780,shift={started:100,duration:1950,ready:{sim:'fully settled'}};
const slow=setup(shift,true,at);slow.snap();const pending=slow.state();
assert.equal(pending.phase,'snapping');assert.equal(pending.request.kind,'trajectory');
assert.equal(pending.preState.exactAt,at);assert.equal(pending.preState.cv[0].x,1.01);assert.equal(pending.visualAt,at);
assert.equal(pending.shiftPresentation.offset,.68);assert.deepEqual(pending.shiftPresentation.shown,pending.preState);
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
const unchanged=setup(shift,true,at,true,false);unchanged.snap();assert.equal(unchanged.state().live,1);assert.equal(unchanged.state().request,undefined);assert.equal(unchanged.state().preShift,null);
const shiftedLandmarks=setup(shift,true,at,true,true);shiftedLandmarks.snap();assert.equal(shiftedLandmarks.state().live,0);assert.equal(shiftedLandmarks.state().request.kind,'trajectory');
const moving=setup(shift,true,at,true,false,true);moving.snap();assert.equal(moving.state().live,0);assert.equal(moving.state().request.kind,'trajectory','Moving receipt must prevent exact-position fast-path reuse');
const invalid=setup(shift,false,at);invalid.snap();assert.equal(invalid.state().phase,'pre');assert.equal(invalid.state().request,undefined);
console.log({midShiftWorker:true,doubleTapBlocked:true,synchronousFallback:true,settledFastPath:true,illegalSnapBlocked:true,exactUnmovedReuse:true,motionGuard:true});
