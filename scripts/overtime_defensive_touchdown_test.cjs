'use strict';
// Actual modeled CPU return touchdowns; terminal OT rules, not NFL outcome calibration.
const fs=require('node:fs'),assert=require('node:assert/strict'),W=require('../engine/simulation-worker.js'),cases=require('../data/diagnostics/opponent-native-v1.json').cases;
const source=fs.readFileSync(require.resolve('../index.html'),'utf8'),worker=fs.readFileSync(require.resolve('../engine/simulation-worker.js'),'utf8');
const get=n=>{const a=source.split('\n'),i=a.findIndex(l=>l.startsWith('function '+n+'('));assert(i>=0);return a[i].endsWith('}')?a[i]:a.slice(i,a.findIndex((l,j)=>j>i&&l==='}')+1).join('\n');};
const take=(s,a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)+1));
const api=new Function('const cl=(x,a,b)=>Math.max(a,Math.min(b,x));const finishRegulation=c=>{c.pending=true;};'+take(worker,'function hash32(str)','function routeFor(')+take(source,'const KICKOFF_PLACEMENT_2026=','function puntPlacementText(')+['playerArchetypeCatalog','validPuntPlacement','puntReceivingSpot','interceptionSpot','validOpponentTimeoutBudget','validOpponentTimeoutReceipt','validCPUOffenseEvidence','validOpponentKickoff','validOpponentPhysics','transitionOT'].map(get).join('\n')+';return {valid:validOpponentPhysics,transitionOT};')();
let finalCases=0;
for(const [i,j,snapCount] of [[1,110,3],[2,108,3],[3,0,1]]){
 const input={...cases[i].input,seed:(cases[i].input.seed+((i+1)*1000+j)*37)>>>0,spot:[2,5,10,15,25,45][j%6],quarter:4,seconds:150,available:150,opponentOvertime:true};
 delete input.opponentKickoffModel;delete input.opponentTimeouts;
 const p=W.simulateOpponentDrive(input);
 assert(api.valid(p,input));assert.equal(p.snaps,snapCount);assert.equal(p.playLog.at(-1).deadReason,'PICK SIX');
 assert.equal(p.points,0);assert.equal(p.defensivePoints,6);assert.equal(p.extraPossessions,0);assert.equal(p.kind,'turnover');assert.equal(p.overtimeWalkoff,true);assert.equal(p.kickoff,undefined);assert.equal(p.kickoffRestarts,undefined);
 for(const bad of [{overtimeWalkoff:undefined},{defensivePoints:7},{points:3},{extraPossessions:1},{kind:'score / kickoff'},{playLog:[...p.playLog,p.playLog[0]],snaps:p.snaps+1},{kickoff:{receivingSpot:25}}])assert(!api.valid({...p,...bad},input));
 for(const playoff of [false,true])for(const lead of [0,3,7]){
  const c={ot:{turns:0,period:1,playoff},points:14,defPoints:14,seconds:150,timeouts:2,drive:0,opponentSnaps:0,opponentPossessions:0};
  const e={result:lead===3?'FIELD GOAL':lead===7?'HANDOFF':'PUNT',good:lead===3,gain:lead===7?5:0,end:4,opponentResolver:()=>p};
  api.transitionOT(c,e,{spot:lead===7?95:45,down:4,need:lead===7?5:8},true,input.seed);
  assert(c.pending);assert.equal(c.points,20+lead);assert.equal(c.defPoints,14);assert.equal(c.opponentPossessions,1);assert.equal(c.opponentSnaps,snapCount);assert.equal(c.seconds,146-p.duration);assert.equal(e.clockDetail.overtimeWalkoff,'you');assert.equal(e.clockDetail.nextSpot,undefined);finalCases++;
 }
}
for(const turns of [0,1,2])for(const playoff of [false,true]){
 const c={ot:{turns,period:1,playoff},points:14,defPoints:14,seconds:90,timeouts:2,drive:0,opponentSnaps:0,opponentPossessions:0};
 const e={result:'INTERCEPTION',gain:0,end:5,returnTD:true,opponentResolver:()=>{throw Error('Walk-off must not start new possession');}};
 api.transitionOT(c,e,{spot:35,down:2,need:8},true,55);
 assert(c.pending);assert.equal(c.points,14);assert.equal(c.defPoints,20);assert.equal(c.seconds,85);assert.equal(c.opponentPossessions,0);assert.equal(e.clockDetail.overtimeWalkoff,'opponent');finalCases++;
}
console.log({actualWalkoffDrives:3,terminalCampaignCases:finalCases,receiptTamperRejected:true});
