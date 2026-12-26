'use strict';
// Actual modeled CPU continuing possession; playoff overtime rules, not NFL outcome calibration.
const fs=require('node:fs'),assert=require('node:assert/strict'),W=require('../engine/simulation-worker.js'),cases=require('../data/diagnostics/opponent-native-v1.json').cases;
const source=fs.readFileSync(require.resolve('../index.html'),'utf8'),worker=fs.readFileSync(require.resolve('../engine/simulation-worker.js'),'utf8');
const get=n=>{const a=source.split('\n'),i=a.findIndex(l=>l.startsWith('function '+n+'('));assert(i>=0);return a[i].endsWith('}')?a[i]:a.slice(i,a.findIndex((l,j)=>j>i&&l==='}')+1).join('\n');};
const take=(s,a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)+1));
const api=new Function('const cl=(x,a,b)=>Math.max(a,Math.min(b,x));const finishRegulation=c=>{c.pending=true;};'+take(worker,'function hash32(str)','function routeFor(')+take(source,'const KICKOFF_PLACEMENT_2026=','function puntPlacementText(')+['playerArchetypeCatalog','validPuntPlacement','puntReceivingSpot','interceptionSpot','validOpponentTimeoutBudget','validOpponentTimeoutReceipt','validCPUOffenseEvidence','validOpponentKickoff','validOpponentPhysics','transitionOT'].map(get).join('\n')+';return {valid:validOpponentPhysics,transitionOT};')();

let finals=0;
for(const [i,j] of [[0,0],[0,1],[0,2]]){
 const secs=[5,12,25,45,90,180][j%6],input={...cases[i].input,seed:(cases[i].input.seed+((i+1)*1000+j+50000)*37)>>>0,spot:[15,25,45,65,85][j%5],quarter:4,seconds:secs,available:secs,lead:[-7,-3,0][(i+j)%3],opponentOvertime:true,opponentOvertimePostseason:true};delete input.opponentTimeouts;
 const p=W.simulateOpponentDrive(input);assert(api.valid(p,input));assert(p.overtimePeriods?.length===1&&p.duration>secs&&p.kind!=='period expired');
 const r=p.overtimePeriods[0];assert.equal(r.elapsed,secs);assert.equal(p.playLog[r.afterSnap].spot,r.spot);assert.equal(p.playLog[r.afterSnap].down,r.down);assert.equal(p.playLog[r.afterSnap].need,r.need);
 for(const bad of [{overtimePeriods:undefined},{overtimePeriods:[]},{overtimePeriods:[{...r,elapsed:r.elapsed+1}]},{overtimePeriods:[{...r,spot:r.spot+1}]},{overtimePeriods:[{...r,down:4}]},{overtimePeriods:[{...r,afterSnap:0}]}])assert(!api.valid({...p,...bad},input));
 assert(!api.valid(p,{...input,opponentOvertimePostseason:false}));
 const c={sourceSeason:'2026',ot:{turns:0,period:1,playoff:true},points:14,defPoints:14,seconds:secs+4,timeouts:2,drive:0,opponentSnaps:0,opponentPossessions:0};
 const e={result:input.lead===-7?'HANDOFF':input.lead===-3?'FIELD GOAL':'PUNT',gain:input.lead===-7?1:0,good:true,end:4,opponentResolver:()=>p};
 const next=api.transitionOT(c,e,{spot:input.lead===-7?99:60,down:4,need:1},true,input.seed);
 assert.equal(c.points,14-input.lead+p.defensivePoints);assert.equal(c.defPoints,14+p.points);assert.equal(c.seconds,900-(p.duration-secs));assert.equal(c.ot.period,2);assert.equal(c.opponentPossessions,1+p.extraPossessions);assert.equal(c.opponentSnaps,p.snaps);assert.deepEqual(e.clockDetail.opponentPeriods,p.overtimePeriods);assert.equal(e.clockDetail.opponent,p.duration);assert.equal(e.clockDetail.periodBreak,'OT PERIOD');assert.equal(c.pending===true,c.points!==c.defPoints);if(!c.pending)assert.equal(next.spot,p.nextSpot);finals++;
}
console.log({actualContinuedDrives:3,campaignCases:finals,receiptTamperRejected:true});
