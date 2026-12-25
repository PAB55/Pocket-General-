'use strict';
// Actual current worker-derived roster fixtures. Compare tracked budget against
// old no-budget worker protocol; no arbitrary simulated score adjustments.
const fs=require('fs'),assert=require('assert/strict'),path=require('path'),root=path.resolve(__dirname,'..');
const src=fs.readFileSync(root+'/engine/simulation-worker.js','utf8'),source=fs.readFileSync(root+'/index.html','utf8'),production=require('../engine/simulation-worker.js');
const token="if(opponentMustStopClock(q,after.sec,lead,burn,timeoutRemaining))";
assert(src.includes(token));
const instrument=src.replace('timeoutEvents=[];let timeoutRemaining=timeoutStart;','timeoutEvents=[],timeoutTrace=[];let timeoutRemaining=timeoutStart;')
.replace(token,"timeoutTrace.push({q,seconds:after.sec,lead,burn,down,need,spot:pos,snaps,result,deadReason});"+token)
.replace("...(timeoutStart!==null?{opponentTimeoutReceipt:{schema:1,start:timeoutStart,remaining:timeoutRemaining,events:timeoutEvents}}:{})};","...(timeoutStart!==null?{opponentTimeoutReceipt:{schema:1,start:timeoutStart,remaining:timeoutRemaining,events:timeoutEvents}}:{}),timeoutTrace};");
const m={exports:{}};new Function('module',instrument)(m);const W=m.exports;
const get=n=>{const a=source.split('\n'),i=a.findIndex(l=>l.startsWith('function '+n+'('));assert(i>=0);return a[i].endsWith('}')?a[i]:a.slice(i,a.findIndex((l,j)=>j>i&&l==='}')+1).join('\n');};
const valid=new Function(get('validOpponentTimeoutBudget')+get('validOpponentTimeoutReceipt')+'return validOpponentTimeoutReceipt;')();
const cases=require('../data/diagnostics/opponent-native-v1.json').cases;
const stats={cases:0,exactOutside:0,corrected:0,extraScrimmage:0,extraKick:0,zeroBudgetExact:0,otExact:0,charged:0,maxCharged:0};
for(const [i,row] of cases.entries())for(let j=0;j<24;j++){
 const sec=[12,17,20,25,30,35][j%6],spot=[20,45,60,80][Math.floor(j/6)%4],lead=[-7,-4,-2,0,3][(i+j)%5],input={...row.input,seed:(row.input.seed+((i+1)*1000+j)*17)>>>0,quarter:4,seconds:sec,available:sec,spot,lead};
 delete input.opponentTimeouts;
 const {timeoutTrace,...old}=W.simulateOpponentDrive(input);assert.deepEqual(old,production.simulateOpponentDrive(input));stats.cases++;
 const p=production.simulateOpponentDrive({...input,opponentTimeouts:3}),{opponentTimeoutReceipt:r,...cand}=p;assert(valid(p,3));stats.charged+=r.events.length;stats.maxCharged=Math.max(stats.maxCharged,r.events.length);
 const bad=timeoutTrace.find(t=>t.q===4&&t.seconds>0&&t.burn>=t.seconds&&t.lead<0);
 if(!bad){assert.deepEqual(cand,old);assert.equal(r.events.length,0);stats.exactOutside++;}
 else{assert.deepEqual(r.events[0],{snap:bad.snaps,quarter:4,seconds:bad.seconds,lead:bad.lead,savedSeconds:bad.burn});assert.deepEqual(cand.playLog.slice(0,old.playLog.length),old.playLog);assert(cand.duration<=input.available);assert(cand.snaps>=old.snaps);
  if(cand.snaps>old.snaps)stats.extraScrimmage++;else{assert(['punt','score / kickoff','missed field goal'].includes(cand.kind)&&cand.kind!==old.kind);stats.extraKick++;}stats.corrected++;
 }
 if(j%6===0){const z=production.simulateOpponentDrive({...input,opponentTimeouts:0}),{opponentTimeoutReceipt:r,...strip}=z;assert.deepEqual(strip,old);assert.deepEqual(r,{schema:1,start:0,remaining:0,events:[]});stats.zeroBudgetExact++;
 const ot={...input,opponentOvertime:true};assert.deepEqual(production.simulateOpponentDrive({...ot,opponentTimeouts:3}),production.simulateOpponentDrive(ot));stats.otExact++;}
}
assert(stats.corrected>0&&stats.exactOutside>0);console.log(JSON.stringify(stats));
