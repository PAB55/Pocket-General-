'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path'),root=path.resolve(__dirname,'..'),PGRecordedEPA=require('../engine/recorded-epa.js');
const source=fs.readFileSync(root+'/index.html','utf8'),worker=fs.readFileSync(root+'/engine/simulation-worker.js','utf8');
const take=(s,a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a))),helper=s=>take(s,'function validOpponentTimeoutBudget(','function runningClockAfter(');
assert.equal(helper(source),helper(worker));
const f=new Function(helper(source)+'return {validOpponentTimeoutBudget,opponentMustStopClock};')();
let grid=0;for(let q=1;q<=5;q++)for(const sec of [0,1,2,4,5,6,10,20,40,120,900])for(const lead of [-7,-4,-1,0,1,4,7])for(const burn of [0,1,5,10,20,40,120])for(const budget of [null,0,1,2,3,4]){
 assert.equal(f.opponentMustStopClock(q,sec,lead,burn,budget),q===4&&sec>0&&lead<0&&burn>=sec&&[1,2,3].includes(budget));grid++;
}
const make=new Function('window','const cl=(x,a,b)=>Math.max(a,Math.min(b,x)),opponentThrough=()=>0,finishRegulation=c=>{c.pending=true;},rng=seed=>()=>.5,snapCalibration=null,hash32=()=>3,n=0;let camp,clockPolicy;const isCampaign=()=>true;'+
 take(source,'function interceptionSpot(','function calculateEPA(')+take(source,'function calculateRecordedEPA(','function epaFmt(')+
 take(source,'function gameRegulation(','// Opponent possessions advance')+take(source,'function regulationRemaining(','function transitionGame(')+
 take(source,'function transitionGameCore(','// Preview the precise clock boundary')+take(source,'function validOpponentTimeoutReceipt(','function validOpponentPhysics(')+
 'return {reg:gameRegulation,check:validOpponentTimeoutReceipt,play:(c,e,state,policy,driveEnd,p)=>{camp=c;clockPolicy=policy;const w={...e,clockPolicy};w.opponentResolver=()=>p;const ep=settledSnapEPA(w,state),next=transitionGameCore(c,w,state,driveEnd,3);return {ep,next,clock:w.clockDetail};}};');
const api=make({PGRecordedEPA}),camp=(q,seconds,opp)=>({regulation:true,quarter:q,seconds,timeouts:3,opponentTimeouts:opp,points:21,defPoints:17,drive:0,opponentPossessions:0,opponentSnaps:0});
const state=(c,spot=25)=>({spot,down:1,need:10,clock:{quarter:c.quarter,seconds:c.seconds,timeouts:c.timeouts,offScore:c.points,defScore:c.defPoints}});
const e={result:'COMPLETE',gain:10,end:1,deadReason:'TACKLED'};
const c=camp(4,12,3);
for(let i=0;i<3;i++){
 const a=api.play(c,e,state(c,25+i*10),'normal',false);
 assert.equal(c.opponentTimeouts,2-i);assert.equal(c.timeouts,3);assert.equal(c.seconds,11-i);assert.equal(a.clock.between,0);assert.equal(a.ep.halfAfter,c.seconds);assert.equal(a.clock.opponentTimeoutsUsed,1);assert.equal(a.clock.opponentTimeoutRole,'defense');assert(a.ep.next);
}
const end=api.play(c,e,state(c,55),'normal',false);assert.equal(c.opponentTimeouts,0);assert.equal(c.seconds,0);assert.equal(end.ep.expired,true);assert.equal(end.clock.opponentTimeoutsUsed,undefined);
const own=camp(4,10,3);const a=api.play(own,e,state(own),'timeout',false);assert.equal(own.timeouts,2);assert.equal(own.opponentTimeouts,3);assert.equal(a.clock.between,0);
const half=camp(2,1,0);half.timeouts=0;const h=api.play(half,e,state(half),'normal',false);assert.equal(half.quarter,3);assert.equal(half.opponentTimeouts,3);assert.equal(half.timeouts,3);assert(h.ep.expired);
const old=camp(4,20,undefined);api.reg(old);assert.equal(old.opponentTimeouts,3);const bad=camp(4,20,99);api.reg(bad);assert.equal(bad.opponentTimeouts,0);
const r={schema:1,start:3,remaining:1,events:[{snap:1,quarter:4,seconds:12,lead:-4,savedSeconds:12},{snap:2,quarter:4,seconds:3,lead:-4,savedSeconds:3}]},p={points:0,duration:26,nextSpot:25,snaps:3,kind:'period expired',opponentTimeoutReceipt:r};
assert(api.check(p,3));for(const no of [{...r,remaining:2},{...r,start:2},{...r,events:[r.events[0],r.events[0]]},{...r,events:[{...r.events[0],snap:4},r.events[1]]},{...r,events:[{...r.events[0],lead:0},r.events[1]]},{...r,events:[{...r.events[0],savedSeconds:11},r.events[1]]}])assert(!api.check({...p,opponentTimeoutReceipt:no},3));
const o=camp(4,30,3),x=api.play(o,{result:'PUNT',gain:0,end:4},state(o),'normal',true,p);
assert.equal(o.opponentTimeouts,1);assert.equal(o.timeouts,3);assert.equal(x.clock.opponentTimeoutsUsed,2);assert.equal(x.clock.opponentTimeoutRole,'offense');assert.deepEqual(x.clock.opponentTimeoutEvents,r.events);assert.equal(x.ep.halfAfter,26);assert.equal(x.clock.opponent,26);
assert(source.includes('camp.timeouts=3;camp.opponentTimeouts=3;'));
console.log(JSON.stringify({grid,browserWorkerParity:true,threeTimeoutBudget:true,ownTimeoutSeparate:true,resetHalftime:true,legacyInit:true,invalidFailClosed:true,opponentReceiptValidated:true,epaClockExact:true}));
