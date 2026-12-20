'use strict';
// Descriptive simulator forecast audit; no calibration is fitted in this file.
const fs=require('node:fs'),assert=require('node:assert/strict');
const {calculateSimulation}=require('../engine/simulation-worker.js');
const dataset=process.argv.slice(2);
assert(dataset.length);
function report(rows){
 const days=new Map(),summarize=rr=>{
  const n=rr.length;
  if(!n)return null;
  return {n,catches:rr.reduce((s,r)=>s+r.yc,0),picks:rr.reduce((s,r)=>s+r.yp,0),
   catchForecast:rr.reduce((s,r)=>s+r.pc,0)/n,pickForecast:rr.reduce((s,r)=>s+r.pp,0)/n,
   catchGap:rr.reduce((s,r)=>s+r.yc-r.pc,0)/n,pickGap:rr.reduce((s,r)=>s+r.yp-r.pp,0)/n,
   catchBrier:rr.reduce((s,r)=>s+(r.yc-r.pc)**2,0)/n,pickBrier:rr.reduce((s,r)=>s+(r.yp-r.pp)**2,0)/n,
   offTargetCatches:rr.filter(r=>r.offTarget&&r.yc).length,offTargetPicks:rr.filter(r=>r.offTarget&&r.yp).length,
   zeroCatchCatches:rr.filter(r=>r.pc===0&&r.yc).length,zeroPickPicks:rr.filter(r=>r.pp===0&&r.yp).length};
 };
 for(const r of rows){if(!days.has(r.cluster))days.set(r.cluster,[]);days.get(r.cluster).push(r);}
 const g=summarize(rows);
 if(!g)return null;
 const loo=[...days.keys()].map(k=>summarize(rows.filter(r=>r.cluster!==k))).filter(Boolean);
 return {...g,clusters:days.size,leaveOneClusterOut:loo.length?{catchGap:[Math.min(...loo.map(x=>x.catchGap)),Math.max(...loo.map(x=>x.catchGap))],pickGap:[Math.min(...loo.map(x=>x.pickGap)),Math.max(...loo.map(x=>x.pickGap))]}:null};
}
for(const file of dataset){
 const cases=JSON.parse(fs.readFileSync(file,'utf8')),rows=[];
 let blocked=0,skipped=0;
 for(const x of cases){
  if(x.calledRun||x.passStyle!=='standard'||x.scenarioInfo?.tracking||x.extended){skipped++;continue;}
  for(const release of [.82,1.19,1.55,2.07]){
   const probe=calculateSimulation(x,{kind:'throw-probe',release,diagnostics:true});
   if(!probe.available){blocked++;continue;}
   for(const c of probe.candidates){
    const d=c.diagnostics,p=c.catchChance??0,q=c.pickRisk??0;assert([p,q].every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert(p+q<=1+1e-9);
    const clean=d.pressure>=2.5&&d.targetDepth>=0&&d.targetDepth<=18,open=clean&&d.releaseSeparation>=3;
    const f=d.forecastAttempt,window=!f?'no-direct-attempt':f.separation>=4.5?'wide-at-arrival':f.separation>=3?'clear-at-arrival':'tight-at-arrival';
    rows.push({cluster:typeof x.day==='number'?x.day:x.snap,day:x.day,snap:x.snap,concept:x.s[0],cover:x.s[5],release,receiver:c.receiver,type:c.type,pc:p,pp:q,yc:+(c.result==='COMPLETE'),yp:+(c.result==='INTERCEPTION'),offTarget:c.offTarget,clean,open,window,reason:d.deadReason,tip:!!c.contact,d});
   }
  }
 }
 const groups={all:report(rows),cleanShort:report(rows.filter(r=>r.clean)),openShort:report(rows.filter(r=>r.open)),controls:report(rows.filter(r=>!r.clean))};
 for(const type of ['bullet','touch','lob']){
  groups['all/'+type]=report(rows.filter(r=>r.type===type));
  groups['open-at-release/'+type]=report(rows.filter(r=>r.open&&r.type===type));
 }
 for(const w of ['no-direct-attempt','tight-at-arrival','clear-at-arrival','wide-at-arrival']){
  groups['open-at-release/'+w]=report(rows.filter(r=>r.open&&r.window===w));
 }
 for(let i=0;i<5;i++){groups['catch-bin-'+i]=report(rows.filter(r=>Math.min(4,Math.floor(r.pc*5))===i));}
 const examples=rows.filter(r=>r.yc&&r.pc===0||r.yp&&r.pp===0).slice(0,30).map(({d,...r})=>({...r,execution:d.executionChance,actual:d.actualAttempt,forecast:d.forecastAttempt}));
 console.log(JSON.stringify({file,inputs:cases.length,blocked,skipped,groups,examples}));
}
