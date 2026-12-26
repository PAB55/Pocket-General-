'use strict';
const W=require('../engine/simulation-worker'),T=require('../engine/engine2-timeline'),assert=require('node:assert/strict');
const concepts=[['INSIDE ZONE',{gap:2.65,width:2.65,read:.68,stretch:0}],['OUTSIDE ZONE',{gap:6.5,width:3.5,read:.78,stretch:1}],['POWER',{gap:3.8,width:1.8,read:.85,stretch:0}],['COUNTER',{gap:4.8,width:2.4,read:.92,stretch:0}],['DUO',{gap:1.3,width:1.5,read:.70,stretch:0,scheme:'double'}],['MID ZONE',{gap:4,width:2.8,read:.72,stretch:0,scheme:'zone'}]];
const D=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),v=(a,b)=>({x:(a.x-b.x)*60,z:(a.z-b.z)*60});let n=0,qMax=0,rbMax=0;
for(const dir of [-1,1])for(const offset of [3,4])for(const [name,c] of concepts){
 const x=T.demoRunInput('INSIDE ZONE',dir,560183);x.calledRun={name,dir,...c};x.s[6][4][0]=[dir*offset,-5];x.preState=null;
 const a=W.calculateSimulation(x),r=W.calculateSimulation(x,{kind:'render-timeline'}),q=i=>({x:r.positions[i*44],z:r.positions[i*44+1]}),at=Array.from({length:31},(_,i)=>i+21).find(i=>i/60<=a.limit&&D(q(i),a.sim[i].rx[4])<=1.25);
 assert(at,'legal actual mesh required');
 const e=W.calculateSimulation(x,{kind:'run',timeline:W.packSimulation(a),event:{i:-1,result:'HANDOFF',gain:0,score:0,end:at/60}});assert.equal(e.catchAt,at/60);assert.equal(e.result,'HANDOFF');assert(e.runFrames.every(f=>f.qb));assert(e.runFrames.length>1);
 let qv={x:0,z:0},qs=[...Array(at+1)].map((_,i)=>q(i)).concat(e.runFrames.slice(1).map(f=>f.qb));
 for(let i=1;i<qs.length;i++){const cur=v(qs[i],qs[i-1]);qMax=Math.max(qMax,D(cur,qv)*60);qv=cur;}
 rbMax=Math.max(rbMax,D(v(e.runFrames[1].runner,e.runFrames[0].runner),v(a.sim[at].rx[4],a.sim[at-1].rx[4])));
 n++;
}
assert(qMax<=9.002,qMax);assert(rbMax<=13/60+1e-8,rbMax);console.log({n,qMax,rbMax,legalHandoff:true});
