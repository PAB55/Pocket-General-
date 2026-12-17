'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict'),Module=require('node:module');
const {patch}=require('./conditioned_cloud_exchange_shadow.cjs');
const root=path.resolve(__dirname,'..'),filename=path.join(root,'engine','simulation-worker.js'),source=fs.readFileSync(filename,'utf8');
const mature=process.argv.includes('--mature'),seamShade=process.argv.includes('--seam-shade');
const live=require(filename),shadow=new Module(filename,module);shadow.filename=filename;shadow.paths=Module._nodeModulePaths(path.dirname(filename));shadow._compile(seamShade?require('./reversible_seam_shade_shadow.cjs').patch(source):patch(source,{mature}),filename);
const lab=require('./diverse_physics_lab.cjs').createDiverseLab(fs.readFileSync(path.join(root,'index.html'),'utf8'),live,require('./physics_self_play.cjs').createLab);
const cohorts=seamShade?['seam-shade-holdout-49ba','seam-shade-holdout-7e83']:mature?['cloud-mature-confirm-58a1','cloud-mature-confirm-e307']:['cloud-exchange-holdout-1d8a','cloud-exchange-holdout-6c42'],times=[1.2,1.8,2.4,3.0],policies=['balanced','vertical'];
const sizes=seamShade?{twin:36,flat:14,single:14,mixed:30}:mature?{twin:32,flat:12,single:12,mixed:24}:{twin:48,flat:18,single:18,mixed:48};
const score=()=>({n:0,comp:0,pick:0,inc:0,other:0}),match=()=>({base:score(),candidate:score(),changed:0,lostComp:0,gainedComp:0});
const group=()=>({'<20':match(),'20–29':match(),'30+':match(),noPass:match()});
const bin=v=>!Number.isFinite(v)?'noPass':v<20?'<20':v<30?'20–29':'30+';
const cell=()=>({windows:0,beforeRelease:0,playsWithAnyExchange:0,holdoutClear:match(),fixed:group(),exchangeWindow:group(),cpuBase:group(),cpuChangedTarget:0,cpuChangedOutcome:0});
const report={variant:seamShade?'reversible safety-only seam shade':mature?'wait for 10.2 yards of depth':'early exchange',design:{cohorts,sizes,times,policies,meaning:'Matched receiver, release, placement and pass type. CPU policy may reselect in separate trials.',
 cohortsDescribe:'Twin: two verticals with no same-side flat. Flat: same two verticals with a sustained flat route on their side. Single: only one same-side vertical. Mixed: unmodified randomized concepts.',
 gate:{minTwinDeepCases:150,minTwinDeepDrop:.025,maxShortDrift:.01,zeroLostClearCompletions:true,flatAndSingleIdentical:true},workerSha256:crypto.createHash('sha256').update(source).digest('hex')},cohorts:{}};
function make(seed,kind,i,scheme='Cover 2'){
 const q=lab.scenario(seed+':'+kind+':'+i,true);
 if(kind==='mixed')return lab.input(q,scheme);
 q.spot=22+i%18;q.need=7+i%6;q.mirror=i%2?1:-1;
 const v=lab.input(q,scheme),x=20+i%4,slot=7+i%3,breakDepth=44+(i%3),weak=-22+i%3;
 v.s[6]=[[[weak,0],[weak,17],[weak+2,25]],[[-9,-1.5],[-9,8],[-14,8]],
  kind==='single'?[[slot,-1.5],[slot,8],[slot-4,8]]:[[slot,-1.5],[slot,24],[slot+1,breakDepth]],
  [[x,0],[x,24],[x-.35,breakDepth]],kind==='flat'?[[13,-2],[24,3.5],[25.2,4]]:[[4,-5],[-4,2],[-10,2]]];
 return v;
}
function add(s,x){
 s.n++;s.comp+=Number(x.result==='COMPLETE');s.pick+=Number(x.result==='INTERCEPTION');
 s.inc+=Number(x.result==='INCOMPLETE');s.other+=Number(!['COMPLETE','INTERCEPTION','INCOMPLETE'].includes(x.result));
}
function compare(g,a,b){add(g.base,a);add(g.candidate,b);g.changed+=a.result!==b.result;
 g.lostComp+=a.result==='COMPLETE'&&b.result!=='COMPLETE';g.gainedComp+=a.result!=='COMPLETE'&&b.result==='COMPLETE';}
if(require.main!==module)module.exports={make,lab,live,cohorts};else {
for(const seed of cohorts){
 const out=report.cohorts[seed]={unsupported:0,flaggedPractice:0,kinds:{}};
 for(const [kind,n] of Object.entries(sizes)){
  const r=out.kinds[kind]=cell();
  for(let i=0;i<n;i++){
   const input=make(seed,kind,i),any=new Set();
   for(const release of times){
    const job={kind:'throw-probe',release,diagnostics:true},a=live.calculateSimulation(input,job),experiment=shadow.exports.calculateSimulation(input,job);
    const {exchangeBeforeRelease,exchangeSnaps,...b}=experiment;
    assert.equal(a.contactTime,b.contactTime);assert.equal(a.limit,b.limit);assert.equal(a.available,b.available);
    if(!a.available)continue;
    r.windows++;r.beforeRelease+=Boolean(exchangeBeforeRelease);
    if(exchangeSnaps>0)any.add(i);else assert.deepEqual(a,b,'No unlabeled changes when exchange never activated.');
    assert.equal(a.candidates.length,b.candidates.length);
    for(let k=0;k<a.candidates.length;k++){
     const p=a.candidates[k],q=b.candidates[k],d=p.diagnostics,c=q.diagnostics,z=bin(d.targetDepth);
     assert.equal(p.receiver,q.receiver);assert.equal(p.type,q.type);assert.equal(p.offTarget,q.offTarget);
     for(const key of ['targetDepth','travel','pressure','releaseGap','executionChance'])assert.equal(d[key],c[key]);
     compare(r.fixed[z],p,q);
     if(exchangeBeforeRelease)compare(r.exchangeWindow[z],p,q);
     if(z==='30+'&&d.releaseSeparation>=3.5&&d.forecastAttempt?.separation>=3.8&&d.forecastAttempt?.reach<=1.0)compare(r.holdoutClear,p,q);
    }
   }
   if(any.size)r.playsWithAnyExchange++;
   for(const policy of policies){
    const job={kind:'agent-snap',policy,diagnostics:true},a=live.calculateSimulation(input,job),b=shadow.exports.calculateSimulation(input,job);
    assert.equal(a.contactTime,b.contactTime);assert.equal(a.pocketLimit,b.pocketLimit);
    add(r.cpuBase[bin(a.intendedAir)].base,a);add(r.cpuBase[bin(b.intendedAir)].candidate,b);
    r.cpuChangedTarget+=Number(a.target!==b.target||a.passType!==b.passType||a.release!==b.release);
    r.cpuChangedOutcome+=Number(a.result!==b.result);
   }
  }
 }
 for(let i=0;i<12;i++){
  const input=make(seed,'twin',i,'Cover 3'),cover=make(seed,'twin',i);
  const cases=[['unsupported',input],['flaggedPractice',{...cover,campaign:false,practiceCoverTwo:true,scenarioInfo:{...cover.scenarioInfo,practiceCoverTwo:true}}]];
  for(const [name,input] of cases){
   const job={kind:'throw-probe',release:2,diagnostics:true},a=live.calculateSimulation(input,job);
   const {exchangeBeforeRelease,exchangeSnaps,...b}=shadow.exports.calculateSimulation(input,job);
   assert.deepEqual(a,b);out[name]+=a.candidates.length;
  }
 }
 const t=out.kinds.twin,g=report.design.gate,d=t.fixed['30+'],s=t.fixed['<20'];
 out.gates={deepVolume:d.base.n>=g.minTwinDeepCases,deepDrop:(d.base.comp-d.candidate.comp)/Math.max(1,d.base.n),
   shortDrift:(s.candidate.comp-s.base.comp)/Math.max(1,s.base.n),lostClear:t.holdoutClear.lostComp,
   flatAndSingleIdentical:['flat','single'].every(k=>Object.values(out.kinds[k].fixed).every(s=>s.changed===0)&&out.kinds[k].cpuChangedOutcome===0)};
 out.passes=out.gates.deepVolume&&out.gates.deepDrop>=g.minTwinDeepDrop&&Math.abs(out.gates.shortDrift)<=g.maxShortDrift&&out.gates.lostClear===0&&out.gates.flatAndSingleIdentical;
}
report.passes=Object.values(report.cohorts).every(s=>s.passes);
console.log(JSON.stringify(report,null,2));
}
