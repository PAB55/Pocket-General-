'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
function audit(source){
 const lines=source.split('\n'),get=n=>{const i=lines.findIndex(x=>x.startsWith('function '+n+'('));assert.ok(i>=0,n);return lines[i].endsWith('}')?lines[i]:lines.slice(i,lines.findIndex((x,j)=>j>i&&x==='}')+1).join('\n');};
 const pre="const cl=(x,a,b)=>Math.max(a,Math.min(b,x));let s=['TEST','1st',10,75],goal=()=>100-s[3],extended=false,eyes=[],motionLog=[],aud=0,hot={},protectionChanged=false,footballReadValue=e=>e.decisionValue||0;";
 const h=new Function(pre+['blankStats','validPuntPlacement','blankFranchiseSpecialTeams','validFranchiseSpecialTeams','recordFranchiseSpecialTeams','recordStats','gameRating','currentPassStats'].map(get).join('\n')+';let sessionStats=blankStats();return {recordStats,gameRating,currentPassStats,sessionStats,blankStats};')();
 const ratingCases=[
 [1,1,25,1,0,'158.3'],[1,0,0,0,1,'0.0'],[1,0,0,0,0,'39.6'],
 [20,15,200,2,1,'118.8'],[0,0,0,0,0,'—'],[1,2,20,0,0,'—'],
 [1,1,20,2,0,'—'],[1,1,20,0,1,'—'],[1,1,NaN,0,0,'—'],
 [1,1,-5,0,0,'79.2']];
 for(const [attempts,completions,passYds,td,picks,want] of ratingCases)assert.equal(h.gameRating({attempts,completions,passYds,td,picks}),want);
 const base={i:0,gain:0,score:100,release:2,target:{z:15},sep:2,type:'bullet',read:0,timing:0,pass:0,eyeScore:0,chains:0};
 const outcomes=[
 ['COMPLETE',25,0,1,1,25,1,0],['INCOMPLETE',0,0,2,1,25,1,0],['INTERCEPTION',0,0,3,1,25,1,1],
 ['THROW AWAY',0,0,4,1,25,1,1],['SACK',-7,0,4,1,25,1,1],['SCRAMBLE',9,-1,4,1,25,1,1],
 ['QB RUN',3,-1,4,1,25,1,1],['HANDOFF',4,-1,4,1,25,1,1],['PUNT',0,-1,4,1,25,1,1],
 ['FIELD GOAL',0,-1,4,1,25,1,1],['PLAY DEAD',0,0,4,1,25,1,1]];
 const totals=h.blankStats();
 for(const [result,gain,i,...want] of outcomes){
  const event={...base,result,gain,i};h.recordStats(h.sessionStats,event);h.recordStats(totals,event);
  assert.deepEqual(Object.values(h.currentPassStats()),want,result);
  assert.equal(h.gameRating(h.currentPassStats()),h.gameRating(totals));
 }
 assert.equal(h.sessionStats.readCount,3);assert.equal(h.sessionStats.away,1);
 assert.equal(h.sessionStats.sacks,1);assert.equal(h.sessionStats.rushAtt,3);
 assert.equal(h.gameRating(h.currentPassStats()),'53.1');
 assert.ok(!source.includes('att++')&&!source.includes('cmp++'),'Old scoreboard counter remains');
 assert.ok(source.includes("if(['COMPLETE','INCOMPLETE','INTERCEPTION','THROW AWAY'].includes(e.result)){qb.stats.attempts++"),'Roster attempt classification');
 return {ratingCases:ratingCases.length,outcomes:outcomes.length,finalRating:h.gameRating(totals)};
}
module.exports=audit;
if(require.main===module)console.log(audit(fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8')));
