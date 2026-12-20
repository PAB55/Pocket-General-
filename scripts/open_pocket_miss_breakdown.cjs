'use strict';
// Reproducible decision grid. The open subset is defined before resolving the pass.
const fs=require('node:fs'), assert=require('node:assert/strict');
const {calculateSimulation}=require('../engine/simulation-worker.js');
const groups={},examples={};let scheduled=0,unavailable=0,skipped=0;
const cases=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
const releases=[.82,1.19,1.55,2.07];
for(const input of cases){
 if(input.calledRun||input.passStyle!=='standard'||input.scenarioInfo?.tracking||input.extended){skipped++;continue;}
 for(const release of releases){
  scheduled++;
  const job={kind:'throw-probe',release}, raw=calculateSimulation(input,job);
  const probe=calculateSimulation(input,{...job,diagnostics:true});
  assert.deepEqual({...probe,candidates:probe.candidates.map(({diagnostics,...c})=>c)},raw);
  if(!probe.available){unavailable++;continue;}
  for(const c of probe.candidates){
   const d=c.diagnostics,a=d.actualAttempt,f=d.forecastAttempt;
   const clean=d.pressure>=2.5,open=d.releaseSeparation>=3,short=d.targetDepth>=0&&d.targetDepth<=18;
   const group=!clean?'pressured':!short?'behind-line-or-deep':!open?'under-3-yd-at-release':'open-short';
   const persistent=group==='open-short'&&f?.separation>=4.5;
   const centered=a?.separation>=4.5&&a?.reach<=.85&&a?.height>=1.15&&a?.height<=2.3;
   const cause=c.result==='COMPLETE'?'complete':c.result==='INTERCEPTION'?'interception':c.contact?.kind==='tip'?'defender-tip':c.offTarget?'placement-miss':!a?'no-catch-attempt':a.separation<3?'tight-at-attempt':centered?'centered-wide-open-drop':'difficult-attempt';
   for(const key of [group,...(persistent?['open-through-projected-arrival']:[])]){
    const g=groups[key]??={n:0,causes:{},centeredAttempts:0,expectedCenteredDrops:0,byType:{}};
    g.n++;g.causes[cause]=(g.causes[cause]||0)+1;
    if(centered&&!c.offTarget&&!c.contact){
     g.centeredAttempts++;g.expectedCenteredDrops+=1-a.chance;
    }
    const type=g.byType[c.type]??={n:0,causes:{}};
    type.n++;type.causes[cause]=(type.causes[cause]||0)+1;
   }
   if(group==='open-short'&&cause!=='complete'){
    const key=persistent?cause+'/open-through-projected-arrival':cause;
    const arr=examples[key]??=[];
    if(arr.length<7)arr.push({day:input.day,snap:input.snap,concept:input.s[0],cover:input.s[5],release,receiver:c.receiver,type:c.type,
       releaseGap:d.releaseSeparation,pocket:d.pressure,depth:d.targetDepth,reason:d.deadReason,placement:d.executionChance,forecast:f,actual:a,offTarget:c.offTarget});
   }
  }
 }
}
console.log(JSON.stringify({days:[...new Set(cases.map(c=>c.day))],inputs:cases.length,scheduled,unavailable,skipped,groups,examples},null,2));
