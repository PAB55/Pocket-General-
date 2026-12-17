'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const {fixture}=require('./open_pocket_audit.cjs');
const source=fs.readFileSync(path.join(__dirname,'../engine/simulation-worker.js'),'utf8'),next=require('../engine/simulation-worker');
const take=n=>source.match(new RegExp('^function '+n+'\\([^]*?^\\}','m'))[0];
const step=new Function(`const DT=1/60,isBlocker=()=>false,dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
 function lane(p,a,b){let x=b.x-a.x,z=b.z-a.z,u=((p.x-a.x)*x+(p.z-a.z)*z)/(x*x+z*z||1);return u>.15&&u<.85?Math.hypot(p.x-a.x-x*u,p.z-a.z-z*u):99;}
 ${take('pocketContactStep')};return pocketContactStep;`)();
const q={x:0,z:0},close={x:0,z:.97},hidden={x:0,z:.86},blockedBy={x:0,z:.43},free={x:1.03,z:0},far={x:5,z:0};
const model=(rush,ol=[])=>({ru:rush,ol,rx:[]});
let c=new Float64Array(2);
for(let i=0;i<16;i++)assert.equal(step(model(i%2?[close,far]:[far,close]),q,1.12,.10,c),-1,'Rushers cannot pool wrap clocks.');
c=new Float64Array(2);
let contact=-1;
for(let i=0;i<9&&contact<0;i++)contact=step(model([hidden,free],[blockedBy]),q,1.12,.10,c);
assert.equal(contact,1,'The closer, blocked rusher cannot hide a free rusher.');
assert.equal(c[0],0);
c=new Float64Array(2);
assert.equal(step(model([close,{x:.4,z:0}]),q,1.12,.10,c),1,'Hard contact closes immediately.');
c=new Float64Array(2);
for(let i=0;i<16;i++)assert.equal(step(model([hidden,far],[blockedBy]),q,1.12,.10,c),-1);
function situation(i,seed){
 const b=fixture(i,seed),variant=i%5;
 if(variant===1||variant===2){b.extended=true;b.ex=[.82,1.25,1.65][i%3];b.side=variant===1?-1:1;b.scenarioInfo.playerRollout=true;}
 if(variant===3){b.extended=true;b.ex=1.1;b.side=0;}
 if(variant===4)b.difficulty=1.0;
 if(i%7===0){b.s[3]=6;b.protection.extra=1;}
 if(i%9===0)b.blockRatings.fill(-.3);
 return {b,variant};
}
function evaluate(before,seed,n=120){
 const groups={};
 for(let i=0;i<n;i++){
  const {b,variant}=situation(i,seed);
  const name=['pocket','rollLeft','rollRight','stepUp','legacy'][variant];
  const g=groups[name]??={n:0,oldSacks:0,newSacks:0,earlier:0,later:0,added:0,removed:0,unchanged:0,changes:[]};
  const old=before.calculateSimulation(b),v=next.calculateSimulation(b);
  assert.deepEqual(v.sim,old.sim,'Sack decision must not move the players or alter protection.');
  const limit=old.limit,newLimit=v.limit;
  g.n++;g.oldSacks+=old.contactTime!==null;g.newSacks+=v.contactTime!==null;
  if(newLimit===limit){g.unchanged++;assert.equal(v.contactTime,old.contactTime);continue;}
  assert.notEqual(name,'legacy');
  g.earlier+=newLimit<limit;g.later+=newLimit>limit;g.added+=old.contactTime===null;g.removed+=v.contactTime===null;
  g.changes.push({fixture:i,oldContact:old.contactTime,newContact:v.contactTime,delta:Math.round(1000*(newLimit-limit))});
 }
 return {seed,groups};
}
if(require.main===module){
 const baselinePath=process.argv[2],baseline=baselinePath?fs.readFileSync(baselinePath,'utf8'):require('node:child_process').execFileSync('git',['show','8c3d1227cbe7cda8f9be40b286da2b90c68f2fa1027cccbb9250ccdb6ae1129b:engine/simulation-worker.js'],{cwd:path.join(__dirname,'..'),encoding:'utf8'});
 const m={exports:{}};new Function('module',baseline)(m);
 const groups=[913117,1299411,1703823,...(process.env.SACK_HOLDOUT? [2587289]:[])].map(s=>evaluate(m.exports,s,Number(process.env.SACK_N??120)));
 // One reproduced step-up: after the free rusher reaches the QB the exact
 // same throw is a sack, but on the preceding frame it can still leave.
 const b=situation(18,913117).b,job={kind:'render-pass-timeline',receiver:1,type:'bullet',releaseTick:149};
 const prior=m.exports.calculateSimulation(b,job),fixed=next.calculateSimulation(b,job),onTime=next.calculateSimulation(b,{...job,releaseTick:147});
 assert.notEqual(prior.play.release,null);assert.equal(fixed.play.result,'SACK');assert.equal(fixed.play.release,null);assert.notEqual(onTime.play.release,null);
 const boundary={prior:prior.play.release,fixed:fixed.limit,onTime:onTime.play.release};
 const totals=Object.fromEntries(['n','earlier','later','added','removed','unchanged','oldSacks','newSacks'].map(k=>[k,groups.reduce((a,r)=>a+Object.values(r.groups).reduce((sum,g)=>sum+g[k],0),0)]));
 console.log(JSON.stringify({scope:'Matched synthetic contact deadlines; deadline is not actual sack rate across thrown passes.',totals,boundary,groups},null,2));
 assert(totals.earlier>0,'A covered inside defender can mask a free rusher in normal simulated play.');
}
module.exports={evaluate,situation};
