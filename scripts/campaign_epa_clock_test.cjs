'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path'), PGRecordedEPA=require('../engine/recorded-epa.js');
const source=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const take=(from,to)=>source.slice(source.indexOf(from),source.indexOf(to,source.indexOf(from)));
const make=new Function('window','const cl=(x,a,b)=>Math.max(a,Math.min(b,x)),gameRegulation=c=>c,finishRegulation=c=>{c.pending=true;},rng=seed=>()=>.5,snapCalibration=null,hash32=()=>3,n=0;let camp,clockPolicy;const isCampaign=()=>true;'+
 take('function interceptionSpot(', 'function calculateEPA(')+
 take('function calculateRecordedEPA(', 'function epaFmt(')+
 take('function consumeGameTime(', '// Opponent possessions advance')+
 take('function regulationRemaining(', 'function transitionGame(')+
 take('function transitionGameCore(', '// Preview the precise clock boundary')+take('function validOpponentTimeoutReceipt(', 'function validOpponentPhysics(')+
 'return (c,e,state,policy,driveEnd)=>{camp=c;clockPolicy=policy; const work={...e,clockPolicy};let opponentSpot=null;work.opponentResolver=(c,spot)=>{opponentSpot=spot;return {points:0,duration:0,nextSpot:23,snaps:0,kind:"fixture kickoff"};};const receipt=settledSnapEPA(work,state);const next=transitionGameCore(c,work,state,driveEnd,3);return {receipt,next,clock:work.clockDetail,opponentSpot};};');
const test=make({PGRecordedEPA});
function check({q=2,seconds=10,spot=40,down=2,need=8,policy='normal',end=3,result='COMPLETE',gain=2,extra={},stop=false}={}){
 const c={quarter:q,seconds,timeouts:3,points:14,defPoints:7,drive:0,opponentPossessions:0,opponentSnaps:0};
 const s={spot,down,need,clock:{quarter:q,seconds,timeouts:3,offScore:14,defScore:7}};
 const a=test(c,{result,gain,end,...extra},s,policy,stop);
 assert.equal(a.receipt.halfBefore-a.receipt.halfAfter,a.clock.snap+a.clock.between);
 if(a.opponentSpot!==null)assert.equal(a.receipt.next.p,a.opponentSpot);
 if(!stop&&a.receipt.next){assert.equal(a.receipt.next.p,a.next.spot);assert.equal(a.receipt.next.d,a.next.down);assert.equal(a.receipt.next.n,a.next.need);}
 return a;
}
assert.equal(check().receipt.next,null); // accepts clock running to halftime
assert.equal(check({result:'INCOMPLETE',gain:0}).receipt.halfAfter,7);
assert.equal(check({policy:'timeout'}).receipt.halfAfter,7);
assert.equal(check({seconds:123}).receipt.halfAfter,120); // crossing two-minute warning
assert.equal(check({q:4}).receipt.next,null);
assert.equal(check({q:1,seconds:3}).receipt.halfAfter,900);
assert.equal(check({seconds:3,spot:95,need:5,gain:5,stop:true}).receipt.points,7);
assert.equal(check({spot:95,need:5,gain:5,stop:true}).receipt.next.p,25);
assert.equal(check({spot:80,down:4,stop:true,result:'FIELD GOAL',gain:0,extra:{good:false}}).receipt.next.p,27);
assert.equal(check({spot:65,down:4,stop:true,result:'PUNT',gain:0}).receipt.next.p,20);
assert.equal(check({spot:5,stop:true,result:'SACK',gain:-5,extra:{deadReason:'SAFETY'}}).receipt.next.p,35);
assert.equal(check({stop:true,result:'INTERCEPTION',gain:0,extra:{returnTD:true}}).receipt.next.sign,1);
assert.equal(check({stop:true,result:'INTERCEPTION',gain:0,extra:{returnEnd:{z:-10}}}).receipt.next.p,70);
console.log('13 in-game campaign EPA clock, scoring, and possession cases passed');
