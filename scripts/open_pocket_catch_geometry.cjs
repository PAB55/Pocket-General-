'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const file=require.resolve('../engine/simulation-worker.js'),raw=fs.readFileSync(file,'utf8');
const mark='actualAttempt:actual.catchAttempt??null';
assert.equal(raw.split(mark).length,2);
const m={exports:{}};
new Function('module',raw.replace(mark,'aimOffset:actual.intendedTarget?dist(actual.intendedTarget,actual.target):0,'+mark))(m);
const stock=require(file).calculateSimulation, probe=m.exports.calculateSimulation;
const round=x=>Math.round(x*1000)/1000;
const cells={},example={},zeros={eligible:0,open:0,nominalOpen:0,lateClose:0,centered:0};
let n=0,snaps=0,unavailable=0,onTargetCompared=0,onTargetMismatch=0;
for(const x of JSON.parse(fs.readFileSync(process.argv[2],'utf8'))){
 if(x.extended||x.calledRun||x.passStyle!=='standard'||x.scenarioInfo?.tracking)continue;
 snaps++;
 for(const release of [.82,1.19,1.55,2.07]){
  const job={kind:'throw-probe',release,diagnostics:true},p=probe(x,job);
  const restore=({diagnostics:{aimOffset,...diagnostics},...c})=>({...c,diagnostics});
  assert.deepEqual({...p,candidates:p.candidates.map(restore)},stock(x,job));
  if(!p.available){unavailable++;continue;}
  for(const c of p.candidates){
   n++;
   const d=c.diagnostics,a=d.actualAttempt,f=d.forecastAttempt;
   if(d.pressure<2.5||d.releaseSeparation<3||d.targetDepth<0||d.targetDepth>18)continue;
   zeros.eligible++;
   if(!c.offTarget&&!c.contact&&a&&f){
    onTargetCompared++;
    if(['elapsed','reach','separation','height'].some(k=>Math.abs(a[k]-f[k])>1e-8))onTargetMismatch++;
   }
   if(c.result!=='INCOMPLETE')continue;
   zeros.open++;
   const nominalOpen=(f?.separation??0)>=4.5;
   if(nominalOpen)zeros.nominalOpen++;
   const outcome=c.contact?'defensive contact':c.offTarget?'placement':!a?'unreachable':a.separation<3?'closed by arrival':a.reach>.85?'outside two-hand reach':a.height<1.15||a.height>2.3?'low/high ball':a.separation<4.5?'nearby defender':'centered and wide';
   zeros.lateClose+=+(outcome==='closed by arrival');
   zeros.centered+=+(outcome==='centered and wide');
   for(const key of ['all',c.type,...(nominalOpen?['nominal-open']:[])]){
    const g=cells[key]??={};
    const row=g[outcome]??={count:0,dropLabel:0,reach:0,height:0,offset:0,attempts:0};
    row.count++;row.dropLabel+=+(d.deadReason==='DROPPED PASS');row.offset+=d.aimOffset;
    if(a){row.attempts++;row.reach+=a.reach;row.height+=a.height;}
   }
   const key=outcome+'/'+(nominalOpen?'wide at projection':'all others');
   if(!example[key])example[key]={day:x.day,snap:x.snap,concept:x.s[0],receiver:c.receiver,release,type:c.type,placement:round(d.aimOffset),reason:d.deadReason,attempt:a,projected:f};
  }
 }
}
assert(n>0&&zeros.open>0);
for(const g of Object.values(cells))for(const row of Object.values(g)){
 row.reach=row.attempts?round(row.reach/row.attempts):null;
 row.height=row.attempts?round(row.height/row.attempts):null;
 row.offset=round(row.offset/row.count);
}
console.log(JSON.stringify({snaps,n,unavailable,counts:zeros,onTargetCompared,onTargetMismatch,cells,example},null,2));
