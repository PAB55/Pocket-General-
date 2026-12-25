'use strict';
const fs=require('fs'),assert=require('assert/strict'),path=require('path'),root=path.resolve(__dirname,'..'),source=fs.readFileSync(root+'/index.html','utf8'),worker=fs.readFileSync(root+'/engine/simulation-worker.js','utf8'),PGRecordedEPA=require('../engine/recorded-epa.js');
const take=(s,a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)));
const cl='const cl=(x,a,b)=>Math.max(a,Math.min(b,x)),gameRegulation=c=>c,finishRegulation=c=>{c.pending=true;},rng=seed=>()=>.5,snapCalibration=null,hash32=()=>3,n=0;let camp,clockPolicy;const isCampaign=()=>true;';
const model=take(source,'const PUNT_PLACEMENT_2026=','function specialTeams(');
const code=take(source,'function interceptionSpot(','function calculateEPA(');
const browser=new Function('window',cl+code+model+take(source,'function calculateRecordedEPA(','function epaFmt(')+take(source,'function consumeGameTime(','// Opponent possessions advance')+take(source,'function regulationRemaining(','function transitionGame(')+take(source,'function transitionOT(','// Preview the precise clock boundary')+take(source,'function validOpponentTimeoutReceipt(','function validOpponentPhysics(')+'return {model:PUNT_PLACEMENT_2026,sample:samplePuntPlacement,valid:validPuntPlacement,spot:puntReceivingSpot,text:puntPlacementText,epa:calculateRecordedEPA,transition:epaTransition,reg:transitionGameCore,ot:transitionOT};')({PGRecordedEPA});
const W=new Function(cl+take(worker,'function interceptionSpot(','function calculateEPA(')+'return {transition:epaTransition,spot:puntReceivingSpot};')();
assert.deepEqual(browser.model,JSON.parse(fs.readFileSync(root+'/data/calibration/punt-placement-2026-w12.json','utf8')));
let tested=0,touchbacks=0,negative=0,placements=new Set();
for(let spot=1;spot<=99;spot++)for(let j=0;j<300;j++){
 const r=browser.sample(spot,(j+.5)/300);assert.deepEqual(r,browser.sample(spot,(j+.5)/300));
 if(spot>60){assert.equal(r,null);continue;}
 assert(browser.valid(r,spot));assert.equal(r.net,100-spot-r.receivingSpot);assert(r.receivingSpot>=1&&r.receivingSpot<=99);if(r.touchback){assert.equal(r.receivingSpot,20);touchbacks++;}if(r.net<0)negative++;placements.add(r.receivingSpot);
 const state={down:4,need:8,spot,clock:{quarter:2,seconds:220}},e={result:'PUNT',gain:0,end:4,punt:r};
 const a=browser.transition(e,state),b=W.transition(e,state);assert.deepEqual(a,b);assert.equal(a.next.p,r.receivingSpot);assert.equal(a.next.sign,-1);
 if(j===0){const ep=browser.epa(e,state);assert.equal(ep.next.p,r.receivingSpot);assert.equal(ep.points,0);}
 tested++;
}
assert(touchbacks>0&&negative>0&&placements.size>=65);
const fallback=spot=>spot+40>=100?20:100-spot-40;
const r=browser.sample(30,.45);
for(const invalid of [null,{...r,net:r.net+1},{...r,spot:31},{...r,receivingSpot:100},{...r,model:'wrong'},{...r,touchback:!r.touchback,receivingSpot:31},{...r,sampleCount:24}]){
 const e={result:'PUNT',gain:0,end:4,punt:invalid};assert.equal(browser.spot(e,30),fallback(30));assert.equal(W.spot(e,30),fallback(30));assert.match(browser.text(invalid,30),/fixed-net/);
}
assert.match(browser.text(r,30),/sampled from clean NFLverse punts/);
for(const [q,seconds] of [[1,600],[2,100],[2,3],[4,120],[4,3],[5,120]]){
 const c={quarter:q,seconds,timeouts:3,points:14,defPoints:14,drive:0,opponentPossessions:0,opponentSnaps:0,...(q===5?{ot:{turns:0,period:1,playoff:false}}:{})};
 const state={spot:30,down:4,need:8,clock:{quarter:q,seconds,timeouts:3,offScore:14,defScore:14}};
 let observed=null;const e={result:'PUNT',gain:0,end:4,punt:r,opponentResolver:(c,spot)=>{observed=spot;return {points:0,duration:0,nextSpot:23,snaps:0,kind:'punt'};}};
 const next=q===5?browser.ot(c,e,state,true,1):browser.reg(c,e,state,true,1);
 if((q===2||q===4)&&seconds===3){assert.equal(observed,null);assert.equal(browser.epa(e,state).next,null);}
 else {assert.equal(observed,r.receivingSpot);assert.equal(next.spot,23);if(q!==5)assert.equal(browser.epa(e,state).next.p,observed);}
}
console.log(JSON.stringify({tested,touchbacks,negative,distinctPlacements:placements.size,browserWorkerParity:true,actualRegulationAndOTPlacement:true,halftimeExpiry:true,legacyAndCorruptFallback:true}));
