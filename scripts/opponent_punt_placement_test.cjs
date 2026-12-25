'use strict';
const assert=require('assert/strict'),fs=require('fs'),path=require('path');
const root=path.resolve(__dirname,'..'),prior=process.argv[2],inputs=process.argv.slice(3);
const W=require(root+'/engine/simulation-worker.js'),B=require(prior+'/engine/simulation-worker.js'),source=fs.readFileSync(root+'/index.html','utf8'),worker=fs.readFileSync(root+'/engine/simulation-worker.js','utf8');
const extract=(s,a,b)=>{const start=s.indexOf(a),end=s.indexOf(b,start);assert(start>=0&&end>start);return s.slice(start,end);};
const model=extract(source,'const PUNT_PLACEMENT_2026=','function puntPlacementText(');
assert.equal(model,extract(worker,'const PUNT_PLACEMENT_2026=','// Autonomous opposing offense'));
const helpers=extract(source,'function validPuntPlacement(','function puntReceivingSpot(');
const fn=new Function(model+helpers+'return {sample:samplePuntPlacement,valid:validPuntPlacement,model:PUNT_PLACEMENT_2026};')();
const totals={exactLegacy:0,nonPunt:0,punts:0,changed:0,touchback:0,negative:0,gameSnaps:0,repeat:0,spots:[]};
for(const file of inputs){for(const [i,row] of JSON.parse(fs.readFileSync(file)).rows.entries()){
 const input=row.input,old=B.simulateOpponentDrive(input),legacy=W.simulateOpponentDrive(input);
 assert.deepEqual(legacy,old);totals.exactLegacy++;
 const current={...input,opponentPuntModel:fn.model.model},p=W.simulateOpponentDrive(current);totals.gameSnaps+=p.snaps;
 if(i%10===0){assert.deepEqual(W.simulateOpponentDrive(current),p);totals.repeat++;}
 if(old.kind!=='punt'){assert.deepEqual(p,old);totals.nonPunt++;continue;}
 assert(p.kind==='punt'&&fn.valid(p.punt,p.end)&&p.punt.receivingSpot===p.nextSpot);
 const {punt,nextSpot,...other}=p,{nextSpot:oldSpot,...otherOld}=old;assert.deepEqual(other,otherOld);
 assert(p.end<58);totals.punts++;totals.changed+=+(nextSpot!==oldSpot);totals.touchback+=+punt.touchback;totals.negative+=+(punt.net<0);totals.spots.push(p.end);
 const supported=Array.from({length:1500},(_,k)=>fn.sample(p.end,(k+.5)/1500)).some(q=>JSON.stringify(q)===JSON.stringify(punt));assert(supported);
 assert(!fn.valid({...punt,net:punt.net+1},p.end));
}}
assert(totals.punts>20&&totals.changed>20&&totals.nonPunt>20);
console.log(JSON.stringify({...totals,spots:[Math.min(...totals.spots),Math.max(...totals.spots)]}));
// The opponent can punt at a period boundary. Do not describe the received
// spot as a playable next possession when the half/game actually ended.
const cl='const cl=(x,a,b)=>Math.max(a,Math.min(b,x)),gameRegulation=c=>c,finishRegulation=c=>{c.pending=true;},rng=seed=>()=>.5,snapCalibration=null,hash32=()=>3,n=0;let camp,clockPolicy;const isCampaign=()=>true;';
const transition=new Function(cl+extract(source,'function interceptionSpot(','function calculateEPA(')+extract(source,'function consumeGameTime(','// Opponent possessions advance')+extract(source,'function regulationRemaining(','function transitionGame(')+extract(source,'function transitionOT(','// Preview the precise clock boundary')+extract(source,'function validOpponentTimeoutReceipt(','function validOpponentKickoff(')+'return {reg:transitionGameCore,ot:transitionOT};')();
const receipt=fn.sample(25,.45);
assert.notEqual(receipt.receivingSpot,25);
for(const [q,sec,duration,expected,show] of [[1,200,60,receipt.receivingSpot,true],[2,100,96,25,false],[4,100,96,receipt.receivingSpot,false],[5,120,60,receipt.receivingSpot,true],[5,120,116,receipt.receivingSpot,false]]){
 const c={quarter:q,seconds:sec,timeouts:3,points:14,defPoints:14,drive:0,opponentPossessions:0,opponentSnaps:0,...(q===5?{ot:{turns:0,period:1,playoff:false}}:{})};
 const e={result:'PUNT',gain:0,end:4,punt:fn.sample(35,.2),opponentResolver:()=>({points:0,duration,nextSpot:receipt.receivingSpot,snaps:3,kind:'punt',end:receipt.spot,punt:receipt})};
 const next=q===5?transition.ot(c,e,{spot:35,down:4,need:8},true,1):transition.reg(c,e,{spot:35,down:4,need:8},true,1);
 assert.equal(next.spot,expected);assert.equal(!!e.clockDetail.opponentPunt,show);if(show)assert.deepEqual(e.clockDetail.opponentPunt,receipt);
}
console.log('Opponent punt regulation/halftime/expiry and overtime next-possession evidence validated.');
