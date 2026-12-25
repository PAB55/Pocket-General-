'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),s=fs.readFileSync(require.resolve('../index.html'),'utf8'),part=(a,b)=>s.slice(s.indexOf('function '+a+'('),s.indexOf('function '+b+'('));
const {verify,drive,record,finish,read,book}=new Function(s.slice(s.indexOf('function franchiseUniqueFinal('),s.indexOf('function franchiseScoreFinals('))+'\n'+part('verifyOpponentRushing','requestOpponentPhysics')+part('blankFranchiseDefenseBox','campaignAfterSnap')+part('franchiseDefenseRecorded','franchiseWeeklyRecapsHTML')+part('safeHistory','historyScore')+"const franchiseTileHTML=a=>a.map(x=>x.join(':')).join('|');return {verify:verifyOpponentRushing,drive:franchiseDefenseDriveBox,record:recordFranchiseOpponentDefense,finish:franchiseDefenseFinal,read:franchiseDefenseRecorded,book:franchiseDefenseBookHTML};")();
const fixture=require('../data/diagnostics/opponent-native-v1.json').cases[0].input,rb=fixture.offensiveLearning.receivers[4],team=fixture.team;
const requested={...fixture,recordRushingCredit:true};
const play=(result,gain,spot=25)=>({result,gain,spot,down:1,need:Math.min(10,100-spot)});
const plays=[play('HANDOFF',-2),play('HANDOFF',5),play('HANDOFF',2,98),play('SCRAMBLE',6),play('QB RUN',-1),play('COMPLETE',12),play('INCOMPLETE',0)],receipt={playLog:plays,snaps:plays.length};
assert.equal(verify(receipt,fixture),receipt);
const v=verify(receipt,requested);for(const p of v.playLog)assert.deepEqual(p.verifiedRusher,p.result==='HANDOFF'?{team,id:rb.id,pos:'RB'}:null);
assert(!plays.some(p=>Object.hasOwn(p,'verifiedRusher')));
for(const bad of [{...requested,offensiveLearning:{...requested.offensiveLearning,receivers:requested.offensiveLearning.receivers.map((p,i)=>i===0?rb:p)}},{...requested,offensiveLearning:null},{...requested,qb:{id:rb.id}}]){
 assert(verify(receipt,bad).playLog.every(p=>p.verifiedRusher===null));
}
const roster=[{id:rb.id,pos:'RB',name:'Runner <&>'},{id:'RB2',pos:'RB',name:'Second'}],club={roster,depth:roster.map(p=>p.id)},c={year:1,week:1,opponentSnaps:plays.length,cpuLeague:{clubs:{[team]:club}}};
record(c,{opponentSource:'physics',opponentSnaps:plays.length,opponentPlayLog:v.playLog},0);
let final=finish(c);
assert.deepEqual(final.rushers,{schema:1,team,players:[{id:rb.id,name:'Runner <&>',pos:'RB',attempts:3,yards:5,td:1}],unattributed:{attempts:2,yards:5,td:0}});
const saved=JSON.stringify(c);record(c,{opponentSource:'physics',opponentSnaps:plays.length,opponentPlayLog:v.playLog},0);assert.equal(JSON.stringify(c),saved);
// Complete final with later statistical drive, no invented runner.
c.opponentSnaps+=5;record(c,{opponentSource:'statistical',opponentSnaps:5},1);assert.deepEqual(finish(c).rushers,final.rushers);
const g={week:1,points:10,opp:7,opponent:team,opponentSnaps:c.opponentSnaps,opponentDefense:finish(c)};
let html=book({results:[g],postResults:[{...g,week:19}]});
assert.match(html,/3 \/ 5 recorded physical carries attributed/);assert.match(html,/2 carries, 5 yards and 0 TD remain unattributed/);assert.match(html,/Runner &lt;&amp;&gt;/);assert.match(html,/Playoffs/);
const corrupted=structuredClone(g);corrupted.opponentDefense.rushers.players[0].yards++;
assert.match(book({results:[corrupted]}),/0 \/ 5 recorded physical carries/);
const wrong=structuredClone(g);wrong.opponent='CHI';assert.match(book({results:[wrong]}),/0 \/ 5 recorded physical carries/);
const older=structuredClone(g);delete older.opponentDefense.rushers;assert.match(book({results:[older]}),/0 \/ 5 recorded physical carries/);
assert(!book({results:[g,g]}).includes('Runner &lt;&amp;&gt;'));
let legacy={year:1,week:2,opponentSnaps:plays.length,cpuLeague:{clubs:{[team]:club}}};
record(legacy,{opponentSource:'physics',opponentSnaps:plays.length,opponentPlayLog:plays},0);delete legacy.opponentDefenseBox.rushers;
legacy.opponentSnaps++;record(legacy,{opponentSource:'physics',opponentSnaps:1,opponentPlayLog:[v.playLog[1]]},1);
assert.deepEqual(finish(legacy).rushers.unattributed,{attempts:5,yards:10,td:1});assert.equal(finish(legacy).rushers.players[0].attempts,1);
// Actual worker physical game receipts; verify exact handoff-only result
// without altering worker, drive outcome, or any existing team box.
const W=require('../engine/simulation-worker');let drives=0,car=0;
for(const f of require('../data/diagnostics/opponent-native-v1.json').cases)for(let j=0;j<4;j++){
 const input={...f.input,seed:(f.input.seed+j)>>>0,recordRushingCredit:true},raw=W.simulateOpponentDrive(input),verified=verify(raw,input),b=drive(raw.playLog,raw.snaps);
 assert.deepEqual(drive(verified.playLog,raw.snaps),b);
 assert.deepEqual(verified.playLog.map(({verifiedRusher,...p})=>p),raw.playLog);
 const count=verified.playLog.filter(p=>p.verifiedRusher).length;
 assert.equal(count,raw.playLog.filter(p=>p.result==='HANDOFF').length);car+=count;drives++;
}
assert(car>0);console.log({drives,actualHandoffs:car,metadataOnly:true,legacyAndCorruptionExcluded:true});
