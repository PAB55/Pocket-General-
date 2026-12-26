'use strict';
// Actual modeled CPU offensive touchdowns; terminal OT rules, not NFL outcome calibration.
const fs=require('node:fs'),assert=require('node:assert/strict'),W=require('../engine/simulation-worker.js'),cases=require('../data/diagnostics/opponent-native-v1.json').cases;
const source=fs.readFileSync(require.resolve('../index.html'),'utf8'),worker=fs.readFileSync(require.resolve('../engine/simulation-worker.js'),'utf8');
const get=n=>{const a=source.split('\n'),i=a.findIndex(l=>l.startsWith('function '+n+'('));assert(i>=0);return a[i].endsWith('}')?a[i]:a.slice(i,a.findIndex((l,j)=>j>i&&l==='}')+1).join('\n');};
const take=(s,a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)+1));
const api=new Function('const cl=(x,a,b)=>Math.max(a,Math.min(b,x));const finishRegulation=c=>{c.pending=true;};'+take(worker,'function hash32(str)','function routeFor(')+take(source,'const KICKOFF_PLACEMENT_2026=','function puntPlacementText(')+['playerArchetypeCatalog','validPuntPlacement','puntReceivingSpot','interceptionSpot','validOpponentTimeoutBudget','validOpponentTimeoutReceipt','validCPUOffenseEvidence','validOpponentKickoff','validOpponentPhysics','transitionOT'].map(get).join('\n')+';return {valid:validOpponentPhysics,transitionOT};')();

let finals=0;
for(const [i,j] of [[0,1],[0,4],[0,8]]){
 const input={...cases[i].input,seed:(cases[i].input.seed+((i+1)*1000+j+15000)*37)>>>0,spot:[15,25,45,65,85][j%5],quarter:4,seconds:150,available:150,lead:[-7,-3,0][(i+j)%3],opponentOvertime:true};
 delete input.opponentKickoffModel;delete input.opponentTimeouts;
 const p=W.simulateOpponentDrive(input);
 assert(api.valid(p,input));assert.equal(p.points,6);assert.equal(p.overtimeOffensiveWalkoff,true);assert.equal(p.kind,'walkoff touchdown');assert.equal(p.defensivePoints,0);
 for(const bad of [{overtimeOffensiveWalkoff:undefined},{points:7},{defensivePoints:6},{extraPossessions:1},{kind:'score / kickoff'},{playLog:[...p.playLog.slice(0,-1),{...p.playLog.at(-1),gain:0}]},{kickoff:{receivingSpot:25}}])assert(!api.valid({...p,...bad},input));
 assert(!api.valid(p,{...input,opponentOvertime:false}));assert(!api.valid(p,{...input,lead:-7})); 
 const c={ot:{turns:0,period:1,playoff:false},points:14,defPoints:14,seconds:155,timeouts:2,drive:0,opponentSnaps:0,opponentPossessions:0};
 const e={result:input.lead===-3?'FIELD GOAL':'PUNT',good:true,gain:0,end:4,opponentResolver:()=>p};
 api.transitionOT(c,e,{spot:45,down:4,need:8},true,input.seed);
 assert(c.pending);assert.equal(c.points,14-input.lead);assert.equal(c.defPoints,20);assert.equal(c.opponentPossessions,1);assert.equal(e.clockDetail.overtimeWalkoff,'opponent offense');assert.equal(e.clockDetail.nextSpot,undefined);finals++;
}
for(const playoff of [false,true]){
 const c={ot:{turns:1,period:1,playoff},points:14,defPoints:14,seconds:90,timeouts:2,drive:0,opponentSnaps:0,opponentPossessions:1};
 const e={result:'QB RUN',gain:1,end:3,opponentResolver:()=>{throw Error('No response after both opportunities');}};
 api.transitionOT(c,e,{spot:99,down:1,need:1},true,55);
 assert(c.pending);assert.equal(c.points,20);assert.equal(c.defPoints,14);assert.equal(c.opponentPossessions,1);assert.equal(c.seconds,87);assert.equal(e.clockDetail.overtimeWalkoff,'you offense');finals++;
 const first={...c,ot:{turns:0,period:1,playoff},points:14,defPoints:14,seconds:90,pending:false,opponentPossessions:0};
 let called=0;const initial={result:'QB RUN',gain:1,end:3,opponentResolver:()=>{called++;return {points:7,duration:10,snaps:2,kind:'score / kickoff',nextSpot:25};}};
 api.transitionOT(first,initial,{spot:99,down:1,need:1},true,55);
 assert(!first.pending);assert.equal(first.points,21);assert.equal(first.defPoints,21);assert.equal(called,1);assert.equal(initial.clockDetail.overtimeWalkoff,undefined);finals++;
}
console.log({actualOffensiveWalkoffDrives:3,terminalAndContinuingCampaignCases:finals,receiptTamperRejected:true});
