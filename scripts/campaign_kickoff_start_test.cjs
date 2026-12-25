'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),root=path.resolve(__dirname,'..'),PGRecordedEPA=require('../engine/recorded-epa.js');
const s=fs.readFileSync(root+'/index.html','utf8'),w=fs.readFileSync(root+'/engine/simulation-worker.js','utf8');
const take=(src,a,b)=>{const i=src.indexOf(a),j=src.indexOf(b,i+1);assert(i>=0&&j>i);return src.slice(i,j)};
const common='const cl=(x,a,b)=>Math.max(a,Math.min(b,x)),isCampaign=()=>true,gameRegulation=c=>c,finishRegulation=c=>{c.pending=true;},snapCalibration=null,n=0;let camp,clockPolicy;';
const api=new Function('window',common+take(w,'function hash32(str)','function routeFor(')+take(s,'const KICKOFF_PLACEMENT_2026=','const PUNT_PLACEMENT_2026=')+
 take(s,'function interceptionSpot(','function calculateEPA(')+take(s,'function calculateRecordedEPA(','function epaFmt(')+
 take(s,'function consumeGameTime(','// Opponent possessions advance')+take(s,'function regulationRemaining(','function transitionGame(')+take(s,'function transitionGameCore(','// Preview the precise clock boundary')+
 take(s,'function validOpponentTimeoutReceipt(','function validOpponentPhysics(')+
 'return {start:campaignKickoffStart,note:campaignKickoffStartNote,run:(c,e,state,end,duration)=>{camp=c;clockPolicy="normal";const copy={...e};copy.opponentResolver=(c,spot,seed,available)=>({points:0,duration:Math.min(duration,available),nextSpot:23,snaps:1,kind:"period expired"});const receipt=settledSnapEPA(copy,state);const next=transitionGameCore(c,copy,state,end,campaignSnapSeed());return {receipt,next,clock:copy.clockDetail,c};}};')({PGRecordedEPA});
const teams='ARI ATL BAL BUF CAR CHI CIN CLE DAL DEN DET GB HOU IND JAX KC LV LAC LAR MIA MIN NE NO NYG NYJ PHI PIT SEA SF TB TEN WAS'.split(' ');
let sampled=0,not25=0,halves=0;
for(const team of teams)for(let year=1;year<=3;year++)for(let week=1;week<=22;week++){
 const c={sourceSeason:'2026',team,year,week};
 for(const stage of ['opening','halftime']){
  const start=api.start(c,stage,0);assert.deepEqual(api.start(JSON.parse(JSON.stringify(c)),stage,0),start);
  assert(start.spot>=1&&start.spot<=99&&start.need===Math.min(10,100-start.spot)&&start.down===1&&start.n===0);
  assert.equal(start.kickoffStart.stage,stage);assert.equal(start.kickoffStart.receivingSpot,start.spot);assert.match(api.note({...c,next:start}),/Modeled/);
  if(start.kickoffStart.touchback)assert([20,35].includes(start.spot));
  assert.equal(api.note({...c,next:{...start,spot:start.spot===99?98:start.spot+1}}),'');
  assert.deepEqual(api.start({...c,sourceSeason:'2023'},stage,0),{spot:25,down:1,need:10,n:0});
  assert.deepEqual(api.start({...c,ot:{}},stage,0),{spot:25,down:1,need:10,n:0});
  sampled++;not25+=+(start.spot!==25);
 }
 for(const [result,end,sec,driveEnd,duration,gain,spot,down,need,points] of [
  ['INCOMPLETE',3,2,false,0,0,40,1,10,0], // actual snap expires Q2
  ['COMPLETE',2,17,false,0,4,40,1,10,0], // between-snap running clock expires Q2
  ['FIELD GOAL',4,3,true,0,0,90,4,5,3], // scoring final snap; no future EP
  ['PUNT',4,6,true,2,0,35,4,8,0] // opponent possession expires Q2; not user EPA across halves
 ]){
  const state={spot,down,need,clock:{quarter:2,seconds:sec,timeouts:0,offScore:14,defScore:7}};
  const event={result,end,gain,...(result==='FIELD GOAL'?{good:true}:{})};
  const input={...c,quarter:2,seconds:sec,timeouts:0,opponentTimeouts:0,points:14,defPoints:7,drive:0,opponentPossessions:0,opponentSnaps:0};
  const a=api.run(input,event,state,driveEnd,duration);assert.equal(a.c.quarter,3);assert.equal(a.c.seconds,900);assert.equal(a.c.timeouts,3);assert.equal(a.c.opponentTimeouts,3);assert.equal(a.c.points,14+points);
  assert.deepEqual(a.next,api.start(c,'halftime'));assert.deepEqual(a.clock.halftimeKickoff,a.next.kickoffStart);assert.equal(a.clock.nextSpot,a.next.spot);
  if(result!=='PUNT')assert.equal(a.receipt.next,null);else assert.equal(a.receipt.next.sign,-1);
  const old=api.run({...c,sourceSeason:'2023',quarter:2,seconds:sec,timeouts:0,opponentTimeouts:0,points:14,defPoints:7,drive:0,opponentPossessions:0,opponentSnaps:0},event,state,driveEnd,duration);
  assert.deepEqual(old.next,{spot:25,down:1,need:10});assert.deepEqual(a.receipt,old.receipt);assert.equal(a.clock.snap,old.clock.snap);assert.equal(a.clock.between,old.clock.between);assert.equal(a.clock.opponent,old.clock.opponent);halves++;
 }
}
console.log(JSON.stringify({sampled,not25,halfBoundaryCases:halves,legacyExact:true,epaExact:true}));
