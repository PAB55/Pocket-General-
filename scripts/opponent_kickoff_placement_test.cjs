'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path'),root=path.resolve(__dirname,'..'),PGRecordedEPA=require('../engine/recorded-epa.js'),W=require('../engine/simulation-worker.js');
const source=fs.readFileSync(root+'/index.html','utf8'),worker=fs.readFileSync(root+'/engine/simulation-worker.js','utf8');
const take=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+1);assert(i>=0&&j>i,[a,b]);return s.slice(i,j);};
const model=take(source,'const KICKOFF_PLACEMENT_2026=','const PUNT_PLACEMENT_2026=');
assert.equal(model,take(worker,'const KICKOFF_PLACEMENT_2026=','const PUNT_PLACEMENT_2026='));
const hash=take(worker,'function hash32(str)','function routeFor('); // local worker hash/rng; same deterministic streams
const common='const cl=(x,a,b)=>Math.max(a,Math.min(b,x)),isCampaign=()=>true,gameRegulation=c=>c,finishRegulation=c=>{c.pending=true;},snapCalibration=null,n=0;let camp,clockPolicy;';
const api=new Function('window',common+hash+model+
 take(source,'function interceptionSpot(','function calculateEPA(')+take(source,'function calculateRecordedEPA(','function epaFmt(')+
 take(source,'function consumeGameTime(','// Opponent possessions advance')+
 take(source,'function regulationRemaining(','function transitionGame(')+take(source,'function transitionGameCore(','// Preview the precise clock boundary')+
 take(source,'function validOpponentTimeoutReceipt(','function validOpponentPhysics(')+
 'return {model:KICKOFF_PLACEMENT_2026,sample:sampleKickoffPlacement,valid:validOpponentKickoff,receipt:scoreKickoffPlacement,run:(c,e,state,end)=>{camp=c;clockPolicy="normal";const seed=campaignSnapSeed(),work={...e};let oppSpot=null;work.opponentResolver=(c,spot)=>{oppSpot=spot;return {points:0,duration:0,nextSpot:23,snaps:0,kind:"fixture kickoff"};};const forecast=settledSnapEPA(work,state,true),actual=settledSnapEPA(work,state);const next=transitionGameCore(c,work,state,end,seed);return {forecast,actual,next,clock:work.clockDetail,oppSpot};}};')({PGRecordedEPA});
const m=api.model;assert.equal(m.samples.reduce((s,x)=>s+x[2],0),1445);assert.equal(m.samples.filter(x=>x[1]===1).reduce((s,x)=>s+x[2],0),277);
const samples=new Map();for(let i=0;i<1445;i++){const r=api.sample((i+.5)/1445);const k=r.receivingSpot+':'+(+r.touchback);samples.set(k,(samples.get(k)||0)+1);}
for(const [spot,tb,n] of m.samples){assert.equal(samples.get(spot+':'+tb),n);if(tb)assert([20,35].includes(spot));}
for(const x of [null,-1,1,NaN,Infinity])assert.equal(api.sample(x),null);
let count=0;
for(const [event,spot,down,need] of [[{result:'COMPLETE',gain:8,end:2},92,1,8],[{result:'HANDOFF',gain:3,end:2},97,3,3],[{result:'FIELD GOAL',gain:0,end:5,good:true},80,4,6],[{result:'INTERCEPTION',gain:0,end:3,returnTD:true,deadReason:'PICK SIX'},45,2,7]]){
 let priorForecast=null;
 for(let w=1;w<=24;w++)for(const quarter of [1,2,3,4])for(const seconds of [1,2,3,5,6,50,900]){
  const c={sourceSeason:'2026',week:w,year:1,quarter,seconds,timeouts:3,opponentTimeouts:3,points:14,defPoints:7,drive:0,opponentPossessions:0,opponentSnaps:0};
  const state={spot,down,need,clock:{quarter,seconds,timeouts:3,offScore:14,defScore:7}};
  const a=api.run(c,event,state,true);
  const expired=[2,4].includes(quarter)&&Math.ceil(event.end)>=seconds;
  if(expired){assert.equal(a.actual.next,null);assert.equal(a.actual.kickoff,undefined);assert.equal(a.clock.scoreKickoff,undefined);continue;}
  assert(a.actual.kickoff&&a.forecast.expectedKickoffPlacement);
  assert.equal(a.actual.next.p,a.actual.kickoff.receivingSpot);
  assert.equal(a.clock.scoreKickoff.receivingSpot,a.actual.next.p);
  if(event.returnTD)assert.equal(a.next.spot,a.actual.next.p);else assert.equal(a.oppSpot,a.actual.next.p);
  assert.equal(a.actual.after,a.actual.points+a.actual.next.sign*PGRecordedEPA.ep(1,a.actual.next.n,a.actual.next.p,a.actual.halfAfter));
  assert.equal(a.actual.value,a.actual.after-a.actual.before);
  const mean=m.samples.reduce((s,[p,,n])=>s+n*PGRecordedEPA.ep(1,Math.min(10,100-p),p,a.actual.halfAfter),0)/m.sampleCount;
  assert.equal(a.forecast.after,a.actual.points+a.actual.next.sign*mean);assert.equal(a.forecast.next,null);
  if(quarter===1&&seconds===50){if(priorForecast!==null)assert.equal(priorForecast,a.forecast.value);priorForecast=a.forecast.value;}
  count++;
 }
}
const old=process.argv[2]?require(path.resolve(process.argv[2],'engine/simulation-worker.js')):null;
const cases=require('../data/diagnostics/opponent-native-v1.json').cases;
const stats={paired:0,legacyExact:0,outsideExact:0,kickoffs:0,changed:0,touchbacks:0,repeat:0,otExact:0,otTieKickoff:0,expiredExact:0,internalRestartScope:0};
for(const [i,row] of cases.entries())for(let j=0;j<40;j++){
 const input={...row.input,seed:(row.input.seed+((i+1)*1000+j)*17)>>>0,spot:[20,45,65,85,95][j%5],quarter:[1,2,3,4][Math.floor(j/5)%4],seconds:[15,120,600,200][(i+j)%4]};input.available=Math.min(input.seconds,180);delete input.opponentKickoffModel;
 const base=W.simulateOpponentDrive(input);if(old){assert.deepEqual(old.simulateOpponentDrive(input),base);stats.legacyExact++;}
 const updated={...input,opponentKickoffModel:m.model},p=W.simulateOpponentDrive(updated);assert(api.valid(p,updated));stats.paired++;
 if(base.playLog.some((play,i)=>play.result==='INTERCEPTION'&&play.deadReason==='PICK SIX'&&base.playLog[i+1])){stats.internalRestartScope++;continue;}
 if(base.kind!=='score / kickoff'||base.duration>=input.available){assert.deepEqual(p,base);stats.outsideExact++;if(base.kind==='score / kickoff')stats.expiredExact++;}
 else{const {kickoff,nextSpot,...rest}=p,{nextSpot:oldSpot,...a}=base;assert.deepEqual(rest,a);assert.equal(oldSpot,25);assert.equal(nextSpot,kickoff.receivingSpot);stats.kickoffs++;stats.changed+=+(nextSpot!==25);stats.touchbacks+=+kickoff.touchback;
 assert(!api.valid({...p,kickoff:{...kickoff,receivingSpot:nextSpot===99?98:nextSpot+1}},updated));assert(!api.valid({...p,nextSpot:nextSpot===99?98:nextSpot+1},updated));assert(!api.valid({...p,kickoff:undefined},updated));}
 if(j%10===0){assert.deepEqual(W.simulateOpponentDrive(updated),p);stats.repeat++;const ot={...input,opponentOvertime:true},a=W.simulateOpponentDrive(ot),b=W.simulateOpponentDrive({...ot,opponentKickoffModel:m.model});if(a.kind==='score / kickoff'&&a.duration<ot.available&&ot.lead+a.points===0){const {kickoff,nextSpot,...newFields}=b,{nextSpot:oldSpot,...oldFields}=a;assert.deepEqual(newFields,oldFields);assert.equal(nextSpot,kickoff.receivingSpot);stats.otTieKickoff++;}else{assert.deepEqual(a,b);stats.otExact++;}}
}
assert(stats.kickoffs>20&&stats.outsideExact>20&&stats.changed>20);
console.log(JSON.stringify({epaCases:count,...stats}));
