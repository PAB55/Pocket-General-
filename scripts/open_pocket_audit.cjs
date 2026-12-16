'use strict';
// Synthetic fixed-throw audit; selection uses release-time geometry, not results.
const assert=require('node:assert/strict');
const worker=require('../engine/simulation-worker.js');
function fixture(i,seed){
 const scheme=['Cover 1','Cover 3','Cover 0 blitz','Tampa 2'][i%4];
 const b={s:['OPEN','2nd',8,40,3.4,scheme,[[[-23,0],[-23,20]],[[-10,-1.5],[-10,8],[1,8]],[[8,-1.5],[8,10]],[[23,0],[23,12]],[[4,-5],[4,0],[10,2]]],[[-18,5],[-8,5],[0,5],[8,5],[-18,15],[0,15],[18,15]]],scenarioInfo:{variant:i%6,rush:4},seedPlay:seed+i,hot:{},eyes:[],extended:false,ex:0,side:0,mir:1,preState:null,motionLog:[],difficulty:1.13,selectedQB:'QB',PROFILES:{QB:[2.8,15,8,0,90,1,7.2]},RECEIVERS:Array.from({length:5},()=>['WR',3,75,8,0,9.2]),protection:{slide:0,extra:0},passStyle:'standard',calledRun:null,aud:0,protectionChanged:false,blockRatings:Array(5).fill(0),opponentPressure:1,campaign:false};
 if(scheme==='Cover 0 blitz'){b.scenarioInfo.rush=6;b.s[7]=b.s[7].slice(0,5);}
 return b;
}
function audit(worker,seed=809021,n=12){
 assert(Number.isSafeInteger(seed)&&seed>=0&&Number.isSafeInteger(n)&&n>=4&&n<=128&&n%4===0);
 const groups={},rows=[];let unavailable=0,parity=0;
 for(let i=0;i<n;i++)for(const release of [1.25,1.75]){
  const input=fixture(i,seed),job={kind:'throw-probe',release},plain=worker.calculateSimulation(input,job),probe=worker.calculateSimulation(input,{...job,diagnostics:true});
  assert.deepEqual({...probe,candidates:probe.candidates.map(({diagnostics,...rest})=>rest)},plain);parity++;
  if(!probe.available){unavailable++;continue;}
  assert.equal(probe.candidates.length,15);
  for(const c of probe.candidates){
   const d=c.diagnostics;
   assert(d&&Number.isFinite(d.pressure)&&Number.isFinite(d.releaseSeparation)&&Number.isFinite(d.targetDepth)&&Number.isFinite(d.travel));
   assert(d.executionChance>=0&&d.executionChance<=1);
   assert.equal(d.forecastReachable,d.forecastCatchSeparation!==null);
   const bucket=d.pressure<2.5?'pressure':d.releaseSeparation<1.5?'tight-clean':d.releaseSeparation>=3?'open-clean':'intermediate-clean';
   const row={seed:input.seedPlay,scheme:input.s[5],release,receiver:c.receiver,type:c.type,bucket,...d,catchChance:c.catchChance,pickRisk:c.pickRisk,result:c.result,offTarget:c.offTarget};rows.push(row);
   for(const key of [bucket,bucket+'/'+c.type]){
    const g=groups[key]??={n:0,completed:0,picks:0,predictedCompletions:0,unreachable:0,offTarget:0,reasons:{}};
    g.n++;g.completed+=Number(c.result==='COMPLETE');g.picks+=Number(c.result==='INTERCEPTION');g.predictedCompletions+=c.catchChance;g.unreachable+=Number(!d.forecastReachable);g.offTarget+=Number(c.offTarget);g.reasons[d.deadReason]=(g.reasons[d.deadReason]||0)+1;
   }
  }
 }
 for(const g of Object.values(groups)){g.completionRate=g.completed/g.n;g.meanForecast=g.predictedCompletions/g.n;}
 return {scope:'Synthetic correlated counterfactual throws; open at release does not imply open at arrival. Not human play or NFL calibration.',seed,n,unavailable,parity,groups,rows};
}
module.exports={fixture,audit};
if(require.main===module)console.log(JSON.stringify(audit(worker,Number(process.argv[2]??809021),Number(process.argv[3]??12)),null,2));
