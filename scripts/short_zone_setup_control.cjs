'use strict';
// One pre-outcome follow-up: reuse the existing Cover 3 preview's contact
// setup/balance calculation when a defender actually used observed pursuit.
// This does not reselect a throw, freeze a result, erase reach or alter a roll.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),Module=require('node:module');
const worker=path.resolve(__dirname,'../engine/simulation-worker.js'),raw=fs.readFileSync(worker,'utf8');
const {openReleaseSource}=require('./short_zone_open_release_audit.cjs');
function replace(s,a,b){assert.equal(s.split(a).length,2,a);return s.replace(a,b);}
const candidate=replace(replace(replace(openReleaseSource(),'const releaseWasOpen=!extended', 'const observedPursuit=new Set();\n const releaseWasOpen=!extended'),
 'const horizon=.24;', 'observedPursuit.add(i);\n    const horizon=.24;'),
 '&&assisted?.has(d.i)&&!deflection','&&(assisted?.has(d.i)||observedPursuit.has(d.i))&&!deflection');
function load(s) {const m=new Module(worker,module);m.filename=worker;m.paths=module.paths;m._compile(s,worker);return m.exports.calculateSimulation;}
const run=[load(raw),load(openReleaseSource()),load(candidate)];
const make=()=>({choices:0,unchanged:0,newCatches:0,lostCatches:0,newPicks:0,lostPicks:0,catchToPick:0,counts:{}});
const add=(g,a,b)=>{
 g.choices++;
 if(a.result===b.result){g.unchanged++;return;}
 const k=a.result+' → '+b.result;g.counts[k]=(g.counts[k]??0)+1;
 g.newCatches+=+(b.result==='COMPLETE');g.lostCatches+=+(a.result==='COMPLETE');g.newPicks+=+(b.result==='INTERCEPTION');
 g.lostPicks+=+(a.result==='INTERCEPTION');g.catchToPick+=+(a.result==='COMPLETE'&&b.result==='INTERCEPTION');
};
for(const src of process.argv.slice(2)){
 const inputs=JSON.parse(fs.readFileSync(src,'utf8'));
 const report={src,fixtures:inputs.length,choices:0,protectedExact:0,openVsDefault:make(),setupVsDefault:make(),setupVsOpen:make(),wideVsDefault:make()};
 for(const x of inputs)for(const release of [.82,1.19,1.55,2.07]){
  const job={kind:'throw-probe',release,diagnostics:true};
  const [old,open,setup]=run.map(f=>f(x,job));
  for(const [j,a] of old.candidates.entries()){
   const b=open.candidates[j],c=setup.candidates[j],d=a.diagnostics;
   report.choices++;
   const eligible=!x.extended&&!['Cover 0 blitz','Cover 1','Cover 2 Man','Cover 1 Robber'].includes(x.s[5])&&a.type!=='bullet'&&d.targetDepth>=0&&d.targetDepth<=18&&d.pressure>=2.5&&d.releaseSeparation>=3;
   if(!eligible){assert.deepEqual(a,b);assert.deepEqual(a,c);report.protectedExact++;continue;}
   for(const other of [b,c]){
    assert.deepEqual([a.receiver,a.type,a.offTarget,d.targetDepth,d.pressure,d.releaseSeparation,d.travel,d.executionChance],[other.receiver,other.type,other.offTarget,other.diagnostics.targetDepth,other.diagnostics.pressure,other.diagnostics.releaseSeparation,other.diagnostics.travel,other.diagnostics.executionChance]);
    assert(other.catchChance>=0&&other.pickRisk>=0&&other.catchChance+other.pickRisk<=1+1e-9);
   }
   add(report.openVsDefault,a,b);add(report.setupVsDefault,a,c);add(report.setupVsOpen,b,c);
   if(d.forecastAttempt?.separation>=4.5)add(report.wideVsDefault,a,c);
  }
 }
 console.log(JSON.stringify(report,null,2));
}
