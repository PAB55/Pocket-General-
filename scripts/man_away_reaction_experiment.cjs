'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const source=fs.readFileSync(require.resolve('../engine/simulation-worker.js'),'utf8');
const load=s=>{const m={exports:{}};new Function('module',s)(m);return m.exports;};
function replace(s,a,b){assert.equal(s.split(a).length,2);return s.replace(a,b);}
const diagnostic=replace(source,'actualAttempt:actual.catchAttempt??null','awayReactorsActual:actual.reactions.filter(r=>r.manFacingAway).map(r=>[r.i,r.delay]),awayReactorsForecast:forecast.reactions.filter(r=>r.manFacingAway).map(r=>[r.i,r.delay]),actualAttempt:actual.catchAttempt??null');
const hook="key==='cv'&&reactionMap.has(i)&&elapsed>=reactionMap.get(i).delay";
const test=replace(diagnostic,hook,hook+"+(reactionMap.get(i).manFacingAway&&intendedDepth>=0&&intendedDepth<=18?.12:0)");
const a=load(diagnostic),b=load(test);
for(const file of process.argv.slice(2)){
 const cases=JSON.parse(fs.readFileSync(file,'utf8'));
 const groups={},examples=[];
 for(const x of cases){
  if(x.calledRun||x.passStyle!=='standard'||x.scenarioInfo?.tracking||x.extended)continue;
  for(const release of [.82,1.19,1.55,2.07]){
   const job={kind:'throw-probe',release,diagnostics:true},one=a.calculateSimulation(x,job),two=b.calculateSimulation(x,job);
   assert.deepEqual([one.available,one.limit,one.candidates.length],[two.available,two.limit,two.candidates.length]);
   for(let j=0;j<one.candidates.length;j++){
    const p=one.candidates[j],q=two.candidates[j],d=p.diagnostics,e=q.diagnostics,m=d.actualAttempt,w=e.actualAttempt,f=d.forecastAttempt,v=e.forecastAttempt;
    const short=d.targetDepth>=0&&d.targetDepth<=18,eligible=short&&(d.awayReactorsActual.length>0||d.awayReactorsForecast.length>0);
    const open=d.pressure>=2.5&&d.releaseSeparation>=3,wide=f?.separation>=4.5;
    assert.equal(p.offTarget,q.offTarget);assert.equal(d.executionChance,e.executionChance);
    assert.deepEqual(d.awayReactorsActual,e.awayReactorsActual);assert.deepEqual(d.awayReactorsForecast,e.awayReactorsForecast);
    if(!eligible)assert.deepEqual(p,q);
    const buckets=['all',eligible?'eligible':'controls',...(eligible&&open?['open-at-release']:[]),...(eligible&&open&&wide?['also-open-at-projected-arrival']:[])];
    for(const key of buckets){
     const g=groups[key]??={choices:0,complete:[0,0],picks:[0,0],tips:[0,0],newCatches:0,lostCatches:0,newPicks:0,lostPicks:0,forecastChanged:0,newClearArrival:0,lostClearArrival:0};
     g.choices++;g.complete[0]+=p.result==='COMPLETE';g.complete[1]+=q.result==='COMPLETE';g.picks[0]+=p.result==='INTERCEPTION';g.picks[1]+=q.result==='INTERCEPTION';
     g.tips[0]+=p.contact?.kind==='tip';g.tips[1]+=q.contact?.kind==='tip';
     g.newCatches+=p.result!=='COMPLETE'&&q.result==='COMPLETE';g.lostCatches+=p.result==='COMPLETE'&&q.result!=='COMPLETE';
     g.newPicks+=p.result!=='INTERCEPTION'&&q.result==='INTERCEPTION';g.lostPicks+=p.result==='INTERCEPTION'&&q.result!=='INTERCEPTION';
     g.forecastChanged+=p.catchChance!==q.catchChance||p.pickRisk!==q.pickRisk;
     g.newClearArrival+=!(f?.separation>=4.5)&&v?.separation>=4.5;g.lostClearArrival+=f?.separation>=4.5&&!(v?.separation>=4.5);
    }
    if(p.result!==q.result&&examples.length<15)examples.push({day:x.day,snap:x.snap,concept:x.s[0],coverage:x.s[5],depth:d.targetDepth,release,type:p.type,receiver:p.receiver,openAtRelease:open,wasWide:wide,base:p.result,test:q.result,actualBefore:m,actualAfter:w});
   }
  }
 }
 console.log(JSON.stringify({file,groups,examples}));
}
