'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),W=require('../engine/simulation-worker.js'),cases=require('../data/diagnostics/opponent-native-v1.json').cases,PGRecordedEPA=require('../engine/recorded-epa.js');
const s=fs.readFileSync(require.resolve('../index.html'),'utf8'),w=fs.readFileSync(require.resolve('../engine/simulation-worker.js'),'utf8');
const take=(src,a,b)=>{const i=src.indexOf(a),j=src.indexOf(b,i+1);assert(i>=0&&j>i);return src.slice(i,j)};
const get=n=>{const a=s.split('\n'),i=a.findIndex(l=>l.startsWith('function '+n+'('));assert(i>=0);return a[i].endsWith('}')?a[i]:a.slice(i,a.findIndex((l,j)=>j>i&&l==='}')+1).join('\n');};
const common='const cl=(x,a,b)=>Math.max(a,Math.min(b,x)),isCampaign=()=>true,gameRegulation=c=>c,lastCampaignGame=()=>null,finishRegulation=c=>{if(c.points===c.defPoints&&!c.ot){c.ot={turns:0,period:1,playoff:false};c.quarter=5;c.seconds=600;}else c.pending=true;},snapCalibration=null,n=0;let camp,clockPolicy;';
const api=new Function('window',common+take(w,'function hash32(str)','function routeFor(')+take(s,'const KICKOFF_PLACEMENT_2026=','const PUNT_PLACEMENT_2026=')+
 take(s,'function interceptionSpot(','function calculateEPA(')+take(s,'function calculateRecordedEPA(','function epaFmt(')+take(s,'function consumeGameTime(','// Opponent possessions advance')+
 take(s,'function regulationRemaining(','function transitionGameCore(')+take(s,'function transitionGameCore(','// Preview the precise clock boundary')+
 ['playerArchetypeCatalog','validOpponentTimeoutBudget','validOpponentTimeoutReceipt','validCPUOffenseEvidence','validOpponentKickoff','validOpponentPhysics'].map(get).join('\n')+
 'return {start:campaignKickoffStart,note:campaignKickoffStartNote,valid:validOpponentPhysics,sample:(seed,suffix)=>sampleKickoffPlacement(rng(hash32(seed+suffix))()),go:(c,e,state,driveEnd,seed,resolve)=>{camp=c;clockPolicy="normal";let called=0,opponentSpot=null;const work={...e,opponentResolver:(c,spot,key,available)=>{called++;opponentSpot=spot;return resolve(c,spot,key,available);}};const next=transitionGame(c,work,state,driveEnd,seed);return {next,clock:work.clockDetail,c,called,opponentSpot};}};')({PGRecordedEPA});
const teams='ARI ATL BAL BUF CAR CHI CIN CLE DAL DEN DET GB HOU IND JAX KC LV LAC LAR MIA MIN NE NO NYG NYJ PHI PIT SEA SF TB TEN WAS'.split(' ');
let openings=0,not25=0,transitionCases=0;
for(const team of teams)for(let week=1;week<=22;week++)for(let year=1;year<=3;year++){
 const c={sourceSeason:'2026',team,year,week,quarter:5,seconds:600,ot:{turns:0,period:1,playoff:false},points:14,defPoints:14,opponentPossessions:0,opponentSnaps:0,drive:0,timeouts:2};
 const start=api.start(c,'overtime',0);assert.deepEqual(start,api.start(structuredClone(c),'overtime',0));assert.equal(start.spot,start.kickoffStart.receivingSpot);assert.equal(start.need,Math.min(10,100-start.spot));assert.equal(start.kickoffStart.stage,'overtime');assert.match(api.note({...c,next:start}),/Modeled overtime/);
 assert.equal(api.note({...c,next:{...start,spot:start.spot===99?98:start.spot+1}}),'');
 assert.deepEqual(api.start({...c,sourceSeason:'2023'},'overtime',0),{spot:25,down:1,need:10,n:0});
 assert.deepEqual(api.start({...c,ot:{...c.ot,turns:1}},'overtime',0),{spot:25,down:1,need:10,n:0});
 openings++;not25+=+(start.spot!==25);
 const reg={...c,quarter:4,seconds:1,timeouts:3};delete reg.ot;
 const x=api.go(reg,{result:'INCOMPLETE',gain:0,end:3},{spot:40,down:2,need:8},false,99,()=>{throw Error('No opponent drive');});
 assert.equal(x.clock.periodBreak,'OVERTIME');assert.equal(x.next.spot,start.spot);assert.deepEqual(x.clock.overtimeKickoff,x.next.kickoffStart);assert.equal(x.clock.nextSpot,x.next.spot);transitionCases++;
}
for(const playoff of [false,true])for(const seconds of [4,150])for(const touchdown of [false,true]){
 const c={sourceSeason:'2026',team:'BUF',year:1,week:2,quarter:5,seconds,ot:{turns:0,period:1,playoff},points:14,defPoints:14,opponentPossessions:0,opponentSnaps:0,drive:0,timeouts:2};
 const e={result:touchdown?'HANDOFF':'FIELD GOAL',gain:touchdown?1:0,good:!touchdown,end:4};
 const x=api.go(c,e,{spot:touchdown?99:75,down:4,need:1},true,100,(_,spot,key,available)=>{
  assert.equal(spot,api.sample(100,':score-kickoff:'+(touchdown?'touchdown':'field-goal')).receivingSpot);
  const points=touchdown?7:3,kickoff=api.sample(key,':cpu-score-kickoff');
  return {points,duration:Math.min(available,12),nextSpot:kickoff.receivingSpot,snaps:2,kind:'score / kickoff',kickoff};
 });
 if(!playoff&&seconds===4){assert(x.c.pending&&x.called===0&&x.c.opponentPossessions===0);assert.equal(x.clock.scoreKickoff,undefined);assert.equal(x.clock.opponentKickoff,undefined);}
 else {assert.equal(x.called,1);assert.equal(x.c.points,x.c.defPoints);assert(!x.c.pending);assert.equal(x.clock.scoreKickoff.receivingSpot,x.opponentSpot);assert.equal(x.clock.opponentKickoff.receivingSpot,x.next.spot);}
 transitionCases++;
}

for(const result of ['HANDOFF','INTERCEPTION']){
 const c={sourceSeason:'2026',team:'BUF',year:1,week:2,quarter:5,seconds:90,ot:{turns:1,period:1,playoff:false},points:14,defPoints:14,opponentPossessions:1,opponentSnaps:0,drive:1,timeouts:2};
 const e={result,gain:result==='HANDOFF'?1:0,returnTD:result==='INTERCEPTION',end:4};
 const x=api.go(c,e,{spot:99,down:1,need:1},true,100,()=>{throw Error('Terminal score must not kick');});
 assert(x.c.pending&&x.called===0&&x.c.opponentPossessions===1);assert.equal(x.clock.scoreKickoff,undefined);assert.equal(x.clock.opponentKickoff,undefined);transitionCases++;
}
let cpuCases=0;
for(const [i,j] of [[0,1],[0,9],[0,18]]){
 const input={...cases[i].input,seed:(cases[i].input.seed+((i+1)*1000+j+32000)*37)>>>0,spot:[15,25,45,65,85][j%5],quarter:4,seconds:[45,150,300][j%3],available:[45,150,300][j%3],lead:[-7,-3,0][(i+j)%3],opponentOvertime:true};delete input.opponentTimeouts;
 const p=W.simulateOpponentDrive(input);assert(api.valid(p,input));
 if(p.kind==='score / kickoff'&&input.lead+p.points===0&&p.duration<input.available){
  assert.deepEqual(p.kickoff,api.sample(input.seed,':cpu-score-kickoff'));assert.equal(p.nextSpot,p.kickoff.receivingSpot);
  assert(!api.valid({...p,kickoff:undefined},input));assert(!api.valid({...p,nextSpot:p.nextSpot===99?98:p.nextSpot+1},input));cpuCases++;
 }
}
assert(cpuCases>0);console.log({openings,not25,transitionCases,cpuCases});
