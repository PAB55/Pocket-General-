'use strict';
// Descriptive comparison only; the experimental unit is a matched receiver/release.
const assert=require('node:assert/strict'),fs=require('node:fs');
const {calculateSimulation}=require('../engine/simulation-worker.js');
const styles=['bullet','touch','lob'];
const times=(process.env.PG_AUDIT_RELEASES??'.82,1.19,1.55,2.07').split(',').map(Number);
assert(times.every(t=>Number.isFinite(t)&&t>=.5&&t<=4));
const wide=a=>a?.separation>=4.5;
const routine=a=>wide(a)&&a.reach<=.85&&a.height>=1.15&&a.height<=2.3;
const finite=(v)=>Number.isFinite(v)?v:null;
function outcome(c){
 if(c.result==='COMPLETE')return 'catch';
 if(c.result==='INTERCEPTION')return 'pick';
 if(c.contact?.kind==='tip')return 'tip';
 if(c.offTarget)return 'off-target';
 const a=c.diagnostics.actualAttempt;
 return !a?'no attempt':routine(a)?'routine drop':a.separation<3?'tight attempt':'difficult attempt';
}
function stats(rr,style){
 const rows=rr.map(r=>r.choices[style]),n=rows.length;
 const count=pred=>rows.filter(pred).length;
 const mean=fn=>rows.reduce((v,c)=>v+fn(c),0)/n;
 const causes=Object.create(null);for(const c of rows){const cause=outcome(c);causes[cause]=(causes[cause]??0)+1;}
 return {causes,meanTravelSeconds:mean(c=>c.diagnostics.travel),catchForecast:mean(c=>c.catchChance??0),pickForecast:mean(c=>c.pickRisk??0),
  offTarget:count(c=>c.offTarget),nominalWide:count(c=>wide(c.diagnostics.forecastAttempt)),
  nominalRoutine:count(c=>routine(c.diagnostics.forecastAttempt)),
  resolvedRoutineOnTarget:count(c=>!c.offTarget&&routine(c.diagnostics.actualAttempt))};
}
function difference(rows,ref,alt){
 const catches=(x)=>+(x.result==='COMPLETE'),picks=(x)=>+(x.result==='INTERCEPTION');
 let gained=0,lost=0,picksAdded=0,picksRemoved=0,nominalDrop=0,nominalGain=0;
 for(const r of rows){
  const a=r.choices[ref],b=r.choices[alt],delta=catches(b)-catches(a),pickDelta=picks(b)-picks(a);
  gained+=+(delta>0);lost+=+(delta<0);picksAdded+=+(pickDelta>0);picksRemoved+=+(pickDelta<0);
  nominalDrop+=+(wide(a.diagnostics.forecastAttempt)&&!wide(b.diagnostics.forecastAttempt));
  nominalGain+=+(!wide(a.diagnostics.forecastAttempt)&&wide(b.diagnostics.forecastAttempt));
 }
 return {gained,lost,picksAdded,picksRemoved,nominalDrop,nominalGain};
}
function summary(rows){
 if(!rows.length)return {n:0};
 return {n:rows.length,days:new Set(rows.map(r=>r.day)).size,scenarios:new Set(rows.map(r=>r.day+':'+r.snap)).size,
  styles:Object.fromEntries(styles.map(t=>[t,stats(rows,t)])),
  paired:{touchVsBullet:difference(rows,'bullet','touch'),lobVsBullet:difference(rows,'bullet','lob')}};
}
for(const file of process.argv.slice(2)){
 const cases=JSON.parse(fs.readFileSync(file,'utf8')),groups={},examples=[];let blocked=0,incomplete=0;
 const add=(k,r)=>(groups[k]??=[]).push(r);
 for(const x of cases){
  if(x.calledRun||x.passStyle!=='standard'||x.scenarioInfo?.tracking||x.extended)continue;
  for(const release of times){
   const probe=calculateSimulation(x,{kind:'throw-probe',release,diagnostics:true});
   if(!probe.available){blocked++;continue;}
   const receivers={};
   for(const c of probe.candidates){const set=(receivers[c.receiver]??={});assert(!set[c.type]);set[c.type]=c;}
   for(const [receiver,choices] of Object.entries(receivers)){
    if(!styles.every(t=>choices[t])){incomplete++;continue;}
    const ds=styles.map(t=>choices[t].diagnostics);
    assert(ds.every(d=>[d.pressure,d.releaseSeparation,d.targetDepth].every(Number.isFinite)));
    assert(ds.every(d=>Math.abs(d.pressure-ds[0].pressure)<1e-6&&Math.abs(d.releaseSeparation-ds[0].releaseSeparation)<1e-6));
    const r={day:x.day,snap:x.snap,concept:x.s[0],coverage:x.s[5],receiver,release,choices};
    add('all',r);
    if(ds[0].pressure<2.5)add('pressure',r);
    if(ds[0].releaseSeparation<3)add('tight at release',r);
    if(ds.every(d=>d.targetDepth>=22))add('22+ yards all styles',r);
    if(ds[0].pressure>=2.5&&ds[0].releaseSeparation>=3&&ds.every(d=>d.targetDepth>=0&&d.targetDepth<=18)){
     add('open short',r);
     if(ds.every(d=>wide(d.forecastAttempt)))add('open short, all arrivals wide',r);
     if(ds.every(d=>routine(d.forecastAttempt)))add('open short, all nominal paths routine',r);
     if(wide(ds[0].forecastAttempt)&&!wide(ds[2].forecastAttempt))add('open short, bullet wide only vs lob',r);
     if(!wide(ds[0].forecastAttempt)&&wide(ds[2].forecastAttempt))add('open short, lob wide only vs bullet',r);
     if(examples.length<12&&choices.bullet.result==='COMPLETE'&&choices.lob.result!=='COMPLETE'&&wide(ds[0].forecastAttempt)&&!wide(ds[2].forecastAttempt)){
      const d={...r,choices:styles.map(t=>{const c=choices[t],q=c.diagnostics;return {t,reason:outcome(c),forecastCatch:c.catchChance,releaseGap:q.releaseSeparation,depth:q.targetDepth,travel:q.travel,arrivalGap:finite(q.forecastAttempt?.separation),actualGap:finite(q.actualAttempt?.separation),height:finite(q.actualAttempt?.height)};})};examples.push(d);
     }
    }
   }
  }
 }
 console.log(JSON.stringify({file,blocked,incomplete,inputs:cases.length,groups:Object.fromEntries(Object.entries(groups).map(([k,v])=>[k,summary(v)])),examples}));
}
