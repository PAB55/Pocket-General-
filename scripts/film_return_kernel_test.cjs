'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const take=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));
const make=new Function('initial','spot','qbPos','const P=(x,z)=>({x,z}),cl=(x,l,h)=>Math.max(l,Math.min(h,x)),DT=1/60,s=[null,null,null,spot],goal=()=>100-spot,dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),qb=()=>qbPos||({x:18,z:12});const flightSample=()=>initial;'+
 take('function move(', '\nfunction ')+take('function copyFrame(', '\nfunction ')+take('function runInterception(', '\nfunction visualQB(')+';return runInterception;');
const base=(z,x=0)=>({cv:[{x,z}],ru:[],rx:Array.from({length:5},()=>({x:20,z:24})),ol:Array.from({length:5},()=>({x:23,z:23}))});
function pair(f,spot,expected){
 const frozen=JSON.stringify(f),run=make(f,spot),e={result:'INTERCEPTION',gain:0,pickDef:0,end:2,pickPoint:f.cv[0]};
 const actual=run({...e}),preview=run({...e},f);
 assert.equal(JSON.stringify(f),frozen,'return changed forecast input frame');
 const {runFrames,...rest}=actual;
 assert.deepEqual(preview,rest);
 assert.ok(runFrames.length);
 if(expected)assert.equal(preview.deadReason,expected);
 return preview;
}
assert.equal(pair(base(25),80,'TOUCHBACK').returnYards,0);
assert.equal(pair(base(-4.9),5,'PICK SIX').returnTD,true);
assert.equal(pair(base(12,26.58),40,'OUT OF BOUNDS').returnYards,0);
assert.ok(pair(base(12),40).returnYards>0);
const goalFrame=base(14),goalRun=make(goalFrame,3,{x:0,z:-7.1}),goalEvent={result:'INTERCEPTION',gain:0,pickDef:0,end:2,pickPoint:goalFrame.cv[0]};
const actual=goalRun({...goalEvent}),projected=goalRun({...goalEvent},goalFrame),{runFrames,...rest}=actual;
assert.ok(runFrames.length>1);
assert.ok(runFrames[1].qb.z < -3,'QB teleported from own end zone to goal line');
assert.ok(Math.hypot(runFrames[1].qb.x-runFrames[0].qb.x,runFrames[1].qb.z-runFrames[0].qb.z)<.01,'First pursuer tick must respect acceleration');
assert.deepEqual(projected,rest,'projection and actual legal field bounds diverged');
console.log('Return projection parity: touchback, pick-six, sideline, and open return; frozen input untouched');
