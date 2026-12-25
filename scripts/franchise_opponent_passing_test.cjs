'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),s=fs.readFileSync(require.resolve('../index.html'),'utf8'),part=(a,b)=>s.slice(s.indexOf('function '+a+'('),s.indexOf('function '+b+'('));
const {verify,drive,record,finish,book}=new Function(s.slice(s.indexOf('function franchiseUniqueFinal('),s.indexOf('function franchiseScoreFinals('))+'\n'+part('verifyOpponentPassing','requestOpponentPhysics')+part('blankFranchiseDefenseBox','campaignAfterSnap')+part('franchiseDefenseRecorded','franchiseWeeklyRecapsHTML')+part('safeHistory','historyScore')+"const cl=(x,a,b)=>Math.max(a,Math.min(b,x));"+s.match(/function gameRating\(a\)\{[^\n]+\}/)[0]+"const franchiseTileHTML=a=>a.map(x=>x.join(':')).join('|');return {verify:verifyOpponentPassing,drive:franchiseDefenseDriveBox,record:recordFranchiseOpponentDefense,finish:franchiseDefenseFinal,book:franchiseDefenseBookHTML};")();
const fixtures=require('../data/diagnostics/opponent-native-v1.json').cases,fixture=fixtures[0].input,team=fixture.team,qb=fixture.qb.id,rx=fixture.offensiveLearning.receivers;
const request={...fixture,recordPassingCredit:true};
const rosterFor=input=>[{id:input.qb.id,pos:'QB',name:'Quarterback <&>'},...input.offensiveLearning.receivers.filter(Boolean).map((p,i)=>({...p,name:'Receiver '+i}))];
const campFor=input=>{const roster=rosterFor(input);return {year:1,week:1,opponentSnaps:0,cpuLeague:{clubs:{[input.team]:{roster,depth:roster.map(a=>a.id)}}}};};
const add=(c,plays,snap)=>{c.opponentSnaps+=plays.length;record(c,{opponentSource:'physics',opponentSnaps:plays.length,opponentPlayLog:plays},snap);};
const play=(result,gain,slot,spot=25)=>({result,gain,spot,down:1,need:Math.min(10,100-spot),passingCredit:{qbId:qb,target:slot}});
const plays=[play('COMPLETE',-2,0),play('COMPLETE',5,1),play('COMPLETE',2,2,98),play('INCOMPLETE',0,3),play('INTERCEPTION',0,4),play('THROW AWAY',0,null),play('SACK',-7,null),play('HANDOFF',4,null)];
const raw={playLog:plays};
assert.equal(verify(raw,fixture),raw);
const verified=verify(raw,request).playLog;
assert.equal(verified.filter(p=>p.verifiedPasser).length,7);assert.equal(verified.filter(p=>p.verifiedTarget).length,5);assert.equal(verified.filter(p=>p.verifiedNoTarget).length,1);
assert.equal(verified[6].verifiedTarget,null);
const duplicate={...request,offensiveLearning:{...request.offensiveLearning,receivers:rx.map((p,i)=>i===1?rx[0]:p)}};
assert.equal(verify(raw,duplicate).playLog[0].verifiedTarget,null);
assert(verify(raw,{...request,qb:{id:rx[0].id}}).playLog.every(p=>p.verifiedPasser===null));
assert.equal(verify({playLog:[play('COMPLETE',2,6)]},request).playLog[0].verifiedTarget,null);
let c=campFor(request);add(c,verified,0);let f=finish(c),p=f.passing;assert.deepEqual(p.qbs.players[0],{id:qb,name:'Quarterback <&>',pos:'QB',attempts:6,completions:3,yards:5,td:1,picks:1,sacks:1,sackYards:-7});
assert.equal(p.noTarget,1);assert.equal(p.receivers.players.length,5);
assert.deepEqual(p.receivers.unattributed,{attempts:0,completions:0,yards:0,td:0,picks:0});
const saved=JSON.stringify(c);record(c,{opponentSource:'physics',opponentSnaps:plays.length,opponentPlayLog:verified},0);assert.equal(JSON.stringify(c),saved);
const g={week:1,points:10,opp:7,opponent:team,opponentSnaps:c.opponentSnaps,opponentDefense:f};
let html=book({results:[g],postResults:[{...g,week:19}]});assert.match(html,/Quarterback &lt;&amp;&gt;/);assert.match(html,/5 verified targets, 1 verified throwaways, 0 attempts/);assert.match(html,/Playoffs/);
for(const change of [x=>x.opponentDefense.passing.qbs.players[0].yards++,x=>x.opponentDefense.passing.receivers.players.push({...x.opponentDefense.passing.receivers.players[0]}),x=>x.opponent='OTHER',x=>delete x.opponentDefense.passing]){
 const z=structuredClone(g);change(z);assert.match(book({results:[z]}),/0 \/ 6 recorded attempts attributed/);
}
assert(!book({results:[g,g]}).includes('Quarterback &lt;&amp;&gt;'));
let older=campFor(request);add(older,plays.map(({passingCredit,...p})=>p),0);delete older.opponentDefenseBox.passing;add(older,verified.slice(0,1),1);let legacy=finish(older).passing;
assert.equal(legacy.qbs.unattributed.attempts,6);assert.equal(legacy.receivers.unattributed.attempts,6);assert.equal(legacy.qbs.players[0].attempts,1);assert.equal(legacy.receivers.players[0].yards,-2);
let missing=campFor(request);missing.cpuLeague.clubs[team].roster.find(a=>a.id===rx[0].id).injury={weeks:1};add(missing,verified,0);assert.equal(finish(missing).passing.receivers.unattributed.yards,-2);
const W=require('../engine/simulation-worker'),old=process.env.PG_BASELINE_WORKER?require(process.env.PG_BASELINE_WORKER):W;let drives=0,attempts=0,targets=new Set();
for(const f of fixtures)for(let j=0;j<8;j++){
 const input={...f.input,seed:(f.input.seed+j)>>>0},base=old.simulateOpponentDrive(input),unchanged=W.simulateOpponentDrive(input),newInput={...input,recordPassingCredit:true},next=W.simulateOpponentDrive(newInput);
 assert.deepEqual(unchanged,base);assert.deepEqual({...next,playLog:next.playLog.map(({passingCredit,...p})=>p)},base);
 const v=verify(next,newInput).playLog;
 assert.deepEqual(drive(v,next.snaps),drive(base.playLog,base.snaps));
 for(const p of v)if(p.verifiedTarget){targets.add(p.passingCredit.target);attempts++;}
 const c=campFor(input);add(c,v,0);assert(finish(c).passing);drives++;
}
assert(targets.size>=3);console.log({drives,verifiedTargets:attempts,distinctSlots:[...targets],baselineExact:true,legacyAndCorruptionExcluded:true});
