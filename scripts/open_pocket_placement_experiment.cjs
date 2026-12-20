'use strict';
// Test a single prespecified bound on already off-target clean/short throws.
// This is a sensitivity check, not evidence that 2.25 yd is NFL-calibrated.
const fs=require('node:fs'),assert=require('node:assert/strict');
const source=fs.readFileSync(require.resolve('../engine/simulation-worker.js'),'utf8');
const load=s=>{const m={exports:{}};new Function('module',s)(m);return m.exports;};
function replace(s,needle,replacement){assert.equal(s.split(needle).length,2);return s.replace(needle,replacement);}
const diagnostics=replace(source,'actualAttempt:actual.catchAttempt??null','aimOffset:actual.intendedTarget?dist(actual.intendedTarget,actual.target):0,actualAttempt:actual.catchAttempt??null');
const needle='miss=.85+Math.pow(noise(8279+e.i*31+Math.round(e.release*100)),1.6)*3.3;';
const cap=replace(diagnostics,needle,`miss0=.85+Math.pow(noise(8279+e.i*31+Math.round(e.release*100)),1.6)*3.3,
 miss=!extended&&!scenarioInfo?.tracking&&e.pressure>=2.5&&e.target.z>=0&&e.target.z<=18&&Math.min(...frameAt(e.release).cv.concat(frameAt(e.release).ru).map(d=>dist(d,route(e.i,e.release))))>=3?Math.min(2.25,miss0):miss0;`);
const a=load(diagnostics),b=load(cap);
for(const file of process.argv.slice(2)){
 const cases=JSON.parse(fs.readFileSync(file,'utf8'));
 let n=0,notLive=0,clamped=0,gains=0,losses=0,newPicks=0,removedPicks=0;
 const casesByType={},misses=[],changed=[],outcome=o=>o.result+' / '+o.diagnostics.deadReason;
 for(const x of cases){
  if(x.extended||x.calledRun||x.passStyle!=='standard'||x.scenarioInfo?.tracking)continue;
  for(const release of [.82,1.19,1.55,2.07]){
   const job={kind:'throw-probe',release,diagnostics:true},one=a.calculateSimulation(x,job),two=b.calculateSimulation(x,job);
   assert.deepEqual([one.available,one.limit,one.candidates.length],[two.available,two.limit,two.candidates.length]);
   if(!one.available){notLive++;continue;}
   for(let j=0;j<one.candidates.length;j++){
    const u=one.candidates[j],v=two.candidates[j],d=u.diagnostics,e=v.diagnostics;
    n++;assert.equal(u.offTarget,v.offTarget);assert.equal(d.executionChance,e.executionChance);assert.equal(u.catchChance,v.catchChance);assert.equal(u.pickRisk,v.pickRisk);
    const open=d.pressure>=2.5&&d.releaseSeparation>=3&&d.targetDepth>=0&&d.targetDepth<=18;
    const row={day:x.day,snap:x.snap,concept:x.s[0],coverage:x.s[5],press:d.pressure,release,type:u.type,receiver:u.receiver,depth:d.targetDepth,openAtRelease:d.releaseSeparation,nominalArrival:d.forecastCatchSeparation,offset:d.aimOffset,offsetCap:e.aimOffset,base:outcome(u),test:outcome(v),actualBefore:d.actualAttempt,actualAfter:e.actualAttempt};
    if(!open||!u.offTarget||d.aimOffset<=2.25+1e-9){assert.deepEqual(u,v);}
    else{
     clamped++;
     assert(Math.abs(e.aimOffset-2.25)<1e-9);
     gains+=u.result!=='COMPLETE'&&v.result==='COMPLETE'; losses+=u.result==='COMPLETE'&&v.result!=='COMPLETE';
     newPicks+=u.result!=='INTERCEPTION'&&v.result==='INTERCEPTION'; removedPicks+=u.result==='INTERCEPTION'&&v.result!=='INTERCEPTION';
     if(outcome(u)!==outcome(v))changed.push(row);
    }
    if(open&&u.offTarget){
     const bins=casesByType[u.type]??={offTarget:0,incomplete:0,aboveCap:0,noAttempt:0};
     bins.offTarget++; bins.incomplete+=u.result==='INCOMPLETE';bins.aboveCap+=d.aimOffset>2.25+1e-9;bins.noAttempt+=!d.actualAttempt;
     if(u.result==='INCOMPLETE'&&!u.contact)misses.push(row);
    }
   }
  }
 }
 console.log(JSON.stringify({file,n,notLive,clamped,gains,losses,newPicks,removedPicks,casesByType,misses,changed}));
}
