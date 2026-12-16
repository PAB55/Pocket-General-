'use strict';
// Candidate is evaluated offline only. Production retains its existing catch timing and probabilities.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {fixture}=require('./open_pocket_audit.cjs');
const {validateSource,summarizeBenchmark}=require('./full_game_smoke_test.cjs');
const OLD="if(wrReach&&catching&&!blocked){";
const GATE="if(wrReach&&catching&&!blocked&&!(difficulty>1.05&&!scenarioInfo?.tracking&&reach>.85&&elapsed<e.travel-.04&&defenders.every(d=>dist(d,receiver)>=2.5)&&((ball.x-receiver.x)*((e.target.x-e.from.x)/e.travel-receiver.vx)+(ball.z-receiver.z)*((e.target.z-e.from.z)/e.travel-receiver.vz)<0))){";
const OLD_LABEL="blocked=true;reason=nearest<1.4?'CONTESTED PASS BREAKUP':'DROPPED PASS';",NEW_LABEL="blocked=true;reason=nearest<1.4?'CONTESTED PASS BREAKUP':e.offTarget?'OFF TARGET · DIFFICULT CATCH':nearest<3||reach>.85?'DIFFICULT CATCH · INCOMPLETE':'DROPPED PASS';";
function patch(s,a,b){assert.equal(s.split(a).length,2);return s.replace(a,b)}
function load(s){const m={exports:{}};new Function('module',s)(m);return m.exports}
function audit(workerSource,indexSource,historical){
 const base=load(workerSource),candidate=load(patch(workerSource,OLD,GATE)),legacy=load(patch(workerSource,NEW_LABEL,OLD_LABEL));
 const cohorts=[];
 for(const seed of [809021,809121,810121,811021]){
  const out={seed,rows:0,availableReleases:0,unavailableReleases:0,parity:0,groups:{},labelChanges:0,gains:0,losses:0,baseReach:0,candidateReach:0,pairedWideAttempts:0};
  for(let i=0;i<12;i++)for(const release of [1.25,1.75]){
   const input=fixture(i,seed),job={kind:'throw-probe',release,diagnostics:true},x=base.calculateSimulation(input,job),y=candidate.calculateSimulation(input,job),z=legacy.calculateSimulation(input,job);
   assert.equal(x.available,y.available);assert.equal(x.available,z.available);
   if(!x.available){out.unavailableReleases++;continue;}out.availableReleases++;
   for(let j=0;j<x.candidates.length;j++){
    const u=x.candidates[j],v=y.candidates[j],w=z.candidates[j],d=u.diagnostics;
    const strip=c=>{const {deadReason,...rest}=c.diagnostics;return {...c,diagnostics:rest}};
    assert.deepEqual(strip(u),strip(w));out.parity++;out.labelChanges+=Number(d.deadReason!==w.diagnostics.deadReason);
    if(d.deadReason==='DROPPED PASS'){const a=d.actualAttempt;assert(a&&!u.offTarget&&a.reach<=.85&&a.separation>=3)}
    if(d.deadReason==='OFF TARGET · DIFFICULT CATCH')assert(u.offTarget);
    out.rows++;out.gains+=Number(u.result!=='COMPLETE'&&v.result==='COMPLETE');out.losses+=Number(u.result==='COMPLETE'&&v.result!=='COMPLETE');
    const group=d.pressure<2.5?'pressure':d.releaseSeparation>=3?'open':'other',arrival=d.forecastCatchSeparation===null?'unreachable':d.forecastCatchSeparation>=3?'wide':d.forecastCatchSeparation>=1.5?'medium':'tight';
    for(const key of ['all',group,group+'/'+arrival]){
     const g=out.groups[key]??={n:0,base:0,candidate:0,basePicks:0,candidatePicks:0,baseNoReach:0,candidateNoReach:0};
     g.n++;g.base+=Number(u.result==='COMPLETE');g.candidate+=Number(v.result==='COMPLETE');g.basePicks+=Number(u.result==='INTERCEPTION');g.candidatePicks+=Number(v.result==='INTERCEPTION');g.baseNoReach+=Number(!d.forecastReachable);g.candidateNoReach+=Number(!v.diagnostics.forecastReachable);
    }
    if(group==='open'&&arrival==='wide'&&d.actualAttempt&&v.diagnostics.actualAttempt){out.baseReach+=d.actualAttempt.reach;out.candidateReach+=v.diagnostics.actualAttempt.reach;out.pairedWideAttempts++}
   }
  }
  out.baseReach/=out.pairedWideAttempts;out.candidateReach/=out.pairedWideAttempts;cohorts.push(out);
 }
 const games=[84,96].map(seed=>{
  const base=validateSource(indexSource,'imperfect',true,4,seed),candidate=validateSource(patch(indexSource,OLD,GATE),'imperfect',true,4,seed),legacy=validateSource(patch(indexSource,NEW_LABEL,OLD_LABEL),'imperfect',true,4,seed);
  const summarize=g=>summarizeBenchmark(g,historical);assert.deepEqual(summarize(base),summarize(legacy));
  return {seed,base:summarize(base),candidate:summarize(candidate)};
 });
 return {schema:1,scope:'Correlated synthetic fixed throws and eight paired synthetic franchise games; not human play or official NFL calibration.',candidateActivated:false,decision:'REJECT: controlled catch improvement does not justify higher full-game completion and reduced interception rates against descriptive historical mirror.',cohorts,games};
}
module.exports={audit};
if(require.main===module){const root=path.join(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');console.log(JSON.stringify(audit(read('engine/simulation-worker.js'),read('index.html'),JSON.parse(read('data/benchmarks/shield-2026-weeks3-13.json'))),null,2))}
