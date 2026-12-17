'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto'),Module=require('node:module');
const {patch}=require('./safety_reach_shadow.cjs');
const root=path.resolve(__dirname,'..'),wp=path.join(root,'engine/simulation-worker.js'),src=fs.readFileSync(wp,'utf8'),worker=require(wp);
const allowExisting=process.argv.includes('--allow-existing');
const candidate=new Module(wp,module);candidate.filename=wp;candidate.paths=Module._nodeModulePaths(path.dirname(wp));candidate._compile(patch(src,{allowExisting}),wp);
const {createLab}=require('./physics_self_play.cjs'),{createDiverseLab}=require('./diverse_physics_lab.cjs');
const lab=createDiverseLab(fs.readFileSync(path.join(root,'index.html'),'utf8'),worker,createLab);
const cohorts=['reachable-help-9aa3','reachable-help-34b1'],schemes=['Cover 1','Cover 2','Cover 3','Cover 4','Cover 0 blitz','Cover 2 Man'];
const n=Number(process.argv[2]||192),times=[1.15,1.75,2.35,2.95],threshold=.03;
const report={variant:allowExisting?'add and redirect reachable help':'add missing reachable help',method:'Identical release, aimed depth, placement, mode and input. Previously unselected zone safeties can react to a reachable path; the redirect variant also permits existing help, but only after its normal delay.',
 methodologyLimits:'This is a synthetic offline stress test, not NFL tracking or a human play mix.',
 gate:{minimumAbsoluteCompletionReductionEach:threshold,shortPathsMustMatch:true,minimumPaired30PlusEach:300},
 nPerCohort:n,times,schemes,sha256:crypto.createHash('sha256').update(src).digest('hex'),cohorts:{}};
for(const name of cohorts){
 const r=report.cohorts[name]={openWindows:0,shortControls:0,deep:0,eligibleDeep:0,completionsBefore:0,completionsAfter:0,picksBefore:0,picksAfter:0,lostCompletions:0,gainedCompletions:0,newInterceptions:0,lostInterceptions:0,changedResults:0,sharpWindowControls:0,changedSharpWindow:0,openForecastControls:0,changedOpenForecast:0};
 for(let i=0;i<n;i++){
  const input=lab.input(lab.scenario(name+':'+i,true),schemes[i%6]);
  for(const release of times){
   const job={kind:'throw-probe',release,diagnostics:true},a=worker.calculateSimulation(input,job),b=candidate.exports.calculateSimulation(input,job);
   assert.equal(a.available,b.available);assert.equal(a.contactTime,b.contactTime);assert.equal(a.limit,b.limit);
   if(!a.available)continue;
   r.openWindows++;assert.equal(a.candidates.length,b.candidates.length);
   a.candidates.forEach((x,j)=>{
    const y=b.candidates[j],d=y.diagnostics,affected=d.shadowHelp;
    delete d.shadowHelp;
    assert.equal(x.receiver,y.receiver);assert.equal(x.type,y.type);assert.equal(x.offTarget,y.offTarget);
    for(const k of ['pressure','releaseSeparation','targetDepth','executionChance','releaseGap','travel'])assert.equal(x.diagnostics[k],d[k]);
    if(d.targetDepth<30){r.shortControls++;assert.equal(affected,0);assert.deepEqual(x,y);return;}
    if(!affected)assert.equal(x.result,y.result,'Never change a played result without a contact-capable safety taking a different path');
    r.deep++;if(affected)r.eligibleDeep++;
    const u=x.result==='COMPLETE',v=y.result==='COMPLETE',p=x.result==='INTERCEPTION',q=y.result==='INTERCEPTION';
    r.completionsBefore+=u;r.completionsAfter+=v;r.picksBefore+=p;r.picksAfter+=q;
    r.lostCompletions+=u&&!v;r.gainedCompletions+=!u&&v;r.newInterceptions+=!p&&q;r.lostInterceptions+=p&&!q;r.changedResults+=x.result!==y.result;
    const window=x.diagnostics.forecastAttempt;
    if(x.diagnostics.releaseSeparation>=4&&window?.separation>=4&&window?.reach<=.75){
     r.sharpWindowControls++;r.changedSharpWindow+=x.result!==y.result;
    }
    if(x.diagnostics.releaseSeparation>=3&&window?.separation>=3.6){
     r.openForecastControls++;r.changedOpenForecast+=x.result!==y.result;
    }
   });
  }
 }
 assert(r.shortControls>0&&r.deep>0);
 r.absoluteCompletionReduction=(r.completionsBefore-r.completionsAfter)/r.deep;
 r.meetsCompletionGate=r.deep>=report.gate.minimumPaired30PlusEach&&r.absoluteCompletionReduction>=threshold;
}
report.passes=Object.values(report.cohorts).every(r=>r.meetsCompletionGate&&r.changedSharpWindow===0);
console.log(JSON.stringify(report,null,2));
