'use strict';
// Paired simulation audit: terminal kick consumes the remaining five seconds.
// Revert just the new policy to reconstruct the prior policy on identical current inputs.
const fs=require('fs'),assert=require('assert/strict'),path=require('path'),root=path.resolve(__dirname,'..');
const source=fs.readFileSync(root+'/index.html','utf8'),worker=fs.readFileSync(root+'/engine/simulation-worker.js','utf8');
const rule=s=>s.slice(s.indexOf('function finalFourthMustContinue('),s.indexOf('function opponentQBContext('));
assert.equal(rule(source),rule(worker),'browser and worker rule differ');
const mustGo=new Function(rule(source)+'return finalFourthMustContinue;')();
let grid=0;
for(let q=1;q<=5;q++)for(const sec of [0,1,2,3,4,5,6,15,120,900])for(let lead=-14;lead<=14;lead++)for(let spot=1;spot<=99;spot++){
 assert.equal(mustGo(q,sec,lead,spot),q===4&&sec>0&&sec<=5&&lead<0&&(lead<-3||spot<58));grid++;
}
const gate="go=legacyGo||(!input.opponentOvertime&&finalFourthMustContinue(q,sec,lead,pos));";
assert(worker.includes(gate));
const instrument=s=>{
 assert(s.includes("const qbAgentEvidence=[],playerRoleEvidence=[],offensiveEvidence=[],playLog=[],kickoffRestarts=[],overtimePeriods=[];"));
 return s.replace("const qbAgentEvidence=[],playerRoleEvidence=[],offensiveEvidence=[],playLog=[],kickoffRestarts=[],overtimePeriods=[];","const qbAgentEvidence=[],playerRoleEvidence=[],offensiveEvidence=[],playLog=[],kickoffRestarts=[],overtimePeriods=[],fourthTrace=[];")
 .replace("if(!go){spend(5);","fourthTrace.push({q,sec,lead,spot:pos,need,go,action:go?'go':pos>=58?'field goal':'punt',available:input.available-duration});if(!go){spend(5);")
 .replace("source:'physics',...(punt?{punt}:{})","source:'physics',...(punt?{punt}:{}),fourthTrace");
};
const load=s=>{const m={exports:{}};new Function('module',s)(m);return m.exports;};
const old=load(instrument(worker.replace(gate,'go=legacyGo;'))),current=load(instrument(worker)),production=require('../engine/simulation-worker.js');
const fixture=require('../data/diagnostics/opponent-native-v1.json'),bases=fixture.cases.map(x=>x.input);
const counts={cases:0,exactOutside:0,corrected:0,otExact:0,finalFourth:0,prefixExact:0};
for(let j=0;j<6;j++)for(let k=0;k<60;k++){
 const base=bases[j],seconds=[17,20,25,30,35][k%5],spot=[20,45,60,80][Math.floor(k/5)%4],lead=[-7,-4,-2,0,3][(j+k)%5];
 const input={...base,seed:(base.seed+((j+1)*1000+k)*17)>>>0,quarter:4,seconds,available:seconds,lead,spot};
 delete input.opponentTimeouts; // Isolate the fourth-down policy from subsequent timeout strategies.
 const frozen=JSON.stringify(input),a=old.simulateOpponentDrive(input),b=current.simulateOpponentDrive(input);counts.cases++;
 const {fourthTrace:at,...ar}=a,{fourthTrace:bt,...br}=b;
 assert.deepEqual(production.simulateOpponentDrive(input),br);assert.equal(JSON.stringify(input),frozen);
 const bad=at.find(x=>mustGo(x.q,x.sec,x.lead,x.spot)&&!x.go);
 counts.finalFourth+=at.filter(x=>x.q===4&&x.sec>0&&x.sec<=5).length;
 if(!bad){assert.deepEqual(b,a);counts.exactOutside++;}
 else{const idx=at.indexOf(bad),v=bt[idx];assert(v?.go);assert.deepEqual({...v,go:false,action:bad.action},bad);assert.deepEqual(bt.slice(0,idx),at.slice(0,idx));assert.deepEqual(br.playLog.slice(0,ar.playLog.length),ar.playLog);assert(br.snaps>ar.snaps);counts.corrected++;counts.prefixExact++;}
 // Overtime is represented by an internal quarter=4 clock, but remains outside this regulation change.
 const ot={...input,opponentOvertime:true};assert.deepEqual(current.simulateOpponentDrive(ot),old.simulateOpponentDrive(ot));counts.otExact++;
}
assert(counts.corrected>0&&counts.exactOutside>0);
console.log(JSON.stringify({grid,...counts,browserWorkerLexicalParity:true,receiptParity:true,regulationOnly:true}));
