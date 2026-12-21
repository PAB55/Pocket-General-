'use strict';
// Stratification only. Raw pocket/geometry gates are descriptive, not NFL labels.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {validateSource}=require('./full_game_smoke_test.cjs');
const source=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const empty=()=>({n:0,c:0,i:0,tip:0,openAtRelease:0,catchEvidence:0,openAtCatch:0,releaseSum:0,arrivalSum:0});
function add(a,x,w=1){
 a.n+=w;a.c+=w*Number(x.result==='COMPLETE');a.i+=w*Number(x.result==='INTERCEPTION');a.tip+=w*Number(x.contact?.kind==='tip');
 a.openAtRelease+=w*Number(x.releaseGap>=3);a.releaseSum+=w*x.releaseGap;
 if(Number.isFinite(x.arrivalGap)){a.catchEvidence+=w;a.arrivalSum+=w*x.arrivalGap;a.openAtCatch+=w*Number(x.arrivalGap>=3);}
}
let start=Number(process.argv[2]??450);
assert(Number.isSafeInteger(start)&&start>=400&&start<=475);
const games=validateSource(source,'imperfect',true,24,start,{maxSnapsPerGame:100});
const all=empty(),chosen=empty(),matched=empty(),alternative=empty(),byShell={},pressure={},byGame=[];
for(const game of games){
 const g=empty();byGame.push(g);
 for(const r of game.throwAudit){
  const c=r.candidates.find(x=>x.receiver===r.selected.receiver&&x.type===r.selected.type);assert(c);
  add(all,c);
  if(c.targetDepth<30)continue;
  add(chosen,c);add(g,c);add(byShell[r.coverage]??=empty(),c);
  add(pressure[c.pocketGap>=2.2?'clear_gap':'tight_gap']??=empty(),c);
  const other=r.candidates.filter(a=>a.targetDepth>=30&&(a.receiver!==c.receiver||a.type!==c.type));
  if(other.length){add(matched,c);for(const x of other)add(alternative,x,1/other.length);}
 }
}
assert.equal(all.n,games.reduce((a,g)=>a+g.attempts,0));assert.equal(all.c,games.reduce((a,g)=>a+g.completions,0));assert.equal(all.i,games.reduce((a,g)=>a+g.picks,0));
assert(Math.abs(matched.n-alternative.n)<1e-6);
const num=v=>Number(v.toFixed(3));
const out=x=>({n:num(x.n),complete:num(x.c),picks:num(x.i),tips:num(x.tip),openAtRelease:num(x.openAtRelease),recordedCatchAttempts:num(x.catchEvidence),openAtCatch:num(x.openAtCatch),meanReleaseGap:x.n?num(x.releaseSum/x.n):null,meanCatchGap:x.catchEvidence?num(x.arrivalSum/x.catchEvidence):null});
console.log(JSON.stringify({seed:start,games:games.length,gamesWithDeep:byGame.filter(g=>g.n).length,all:out(all),chosenDeep:out(chosen),matchedDeep:out(matched),otherDeepChoices:out(alternative),selectedDeepByCoverage:Object.fromEntries(Object.entries(byShell).map(([k,v])=>[k,out(v)])),selectedDeepByPocketGap:Object.fromEntries(Object.entries(pressure).map(([k,v])=>[k,out(v)]))},null,2));
