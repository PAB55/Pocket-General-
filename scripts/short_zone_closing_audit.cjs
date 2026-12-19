'use strict';
// Internal paired sensitivity test; this cannot calibrate NFL defender reactions.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{fixture}=require('./open_pocket_audit.cjs');
const src=fs.readFileSync(path.join(__dirname,'../engine/simulation-worker.js'),'utf8');
const needle='    target=ballAt(e,Math.min(e.travel,seen+lead));v=react.speed;';
assert.equal(src.split(needle).length,2);
const staged=`    const shortZone=difficulty>1.05&&!scenarioInfo?.tracking&&!man()&&!deepRole(s[5],i,players.cv.length)&&intendedDepth>=0&&intendedDepth<=18;
    if(shortZone)lead=Math.min(lead,.16+seen*.40);
`+needle;
function load(source){const m={exports:{}};new Function('module',source)(m);return m.exports}
const baseline=load(src),test=load(src.replace(needle,staged));
const causes=(r,c)=>{r[c.diagnostics.deadReason]=(r[c.diagnostics.deadReason]??0)+1;};
const approx=(a,b)=>Math.abs(a-b)<1e-9;
function audit(inputs){
 const cohorts={},changedExamples=[],stats={n:0,allGains:0,allLosses:0,noChangeControls:0,changedForecastControls:0,changedControl:0};
 for(const b of inputs)for(const release of [.82,1.19,1.74]){
  const job={kind:'throw-probe',release,diagnostics:true},x=baseline.calculateSimulation(b,job),y=test.calculateSimulation(b,job);
  assert.deepEqual({...x,candidates:[]},{...y,candidates:[]});
  for(let i=0;i<x.candidates.length;i++){
   const a=x.candidates[i],c=y.candidates[i],d=a.diagnostics,f=c.diagnostics,arrival=d.actualAttempt;
   assert.deepEqual([a.offTarget,d.executionChance,d.pressure,d.releaseSeparation,d.targetDepth,d.travel],[c.offTarget,f.executionChance,f.pressure,f.releaseSeparation,f.targetDepth,f.travel]);
   const scheme=b.s[5],man=['Cover 0 blitz','Cover 1','Cover 2 Man','Cover 1 Robber'].includes(scheme),depth=d.targetDepth<0||d.targetDepth>18?'depth control':'short/mid';
   const group=b.difficulty<=1.05?'pro':man?'man':depth==='depth control'?depth:d.pressure<2.5?'pressure':d.releaseSeparation>=3?'open at release':'tight at release';
   const g=cohorts[group]??={n:0,baselineCmp:0,candidateCmp:0,baselineInt:0,candidateInt:0,pairedArrival:0,baselineContested:0,candidateContested:0,pairedArrivalYardsChange:0,preservedCleanAtArrival:0,cleanLost:0,baselineCauses:{},candidateCauses:{}};
   g.n++;stats.n++;g.baselineCmp+=a.result==='COMPLETE';g.candidateCmp+=c.result==='COMPLETE';g.baselineInt+=a.result==='INTERCEPTION';g.candidateInt+=c.result==='INTERCEPTION';causes(g.baselineCauses,a);causes(g.candidateCauses,c);
   const delta=(c.result==='COMPLETE')-(a.result==='COMPLETE');stats.allGains+=delta>0;stats.allLosses+=delta<0;
   if(group==='pro'||group==='man'||group==='depth control'){
    stats.noChangeControls++;if(!approx(a.pickRisk,c.pickRisk)||!approx(a.catchChance,c.catchChance))stats.changedForecastControls++;
    if(JSON.stringify(a)!==JSON.stringify(c))stats.changedControl++;
   }
   if(arrival&&f.actualAttempt){g.pairedArrival++;g.baselineContested+=arrival.separation<1.4;g.candidateContested+=f.actualAttempt.separation<1.4;g.pairedArrivalYardsChange+=f.actualAttempt.separation-arrival.separation;}
   if(arrival&&arrival.separation>=4.5&&arrival.reach<=.74&&a.result==='COMPLETE'&&!a.offTarget){
    g.preservedCleanAtArrival++;g.cleanLost+=c.result!=='COMPLETE';
   }
   if(delta&&changedExamples.length<8)changedExamples.push({play:b.s[0],scheme,seed:b.seedPlay,receiver:a.receiver,type:a.type,release,releaseSeparation:d.releaseSeparation,old:[a.result,d.deadReason,arrival?.separation],next:[c.result,f.deadReason,f.actualAttempt?.separation]});
  }
 }
 return {stats,cohorts,changedExamples};
}
const actual=process.argv[2];
if(actual)console.log(JSON.stringify({browserDailyFive:true,...audit(JSON.parse(fs.readFileSync(actual,'utf8')))}));
else for(const seed of [95681821,39044617]){
 const inputs=Array.from({length:56},(_,i)=>{
  const b=fixture(i,seed);if(i%11===2)b.difficulty=1;
  if(i%5===0)b.s[6][0]=[[-22,0],[-22,38]];
  if(i%5===1)b.s[7][2]=[0,8];
  return b;
 });
 console.log(JSON.stringify({seed,...audit(inputs)}));
}
