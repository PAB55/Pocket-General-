'use strict';
// Offline audit only: preselect throws by forecast/geometry, not by sampled result.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),worker=require('../engine/simulation-worker'),{createDiverseLab}=require('./diverse_physics_lab.cjs'),{createLab}=require('./physics_self_play.cjs');
const lab=createDiverseLab(fs.readFileSync(path.join(root,'index.html'),'utf8'),worker,createLab);
const sizes=Number(process.argv[2]||192),splits=['window-a-7d18','window-b-b36f'];
const schemes=['Cover 1','Cover 2','Cover 3','Cover 4','Cover 0 blitz','Cover 2 Man'];
const policies=['quick','balanced','vertical','patient'];
const times=[.95,1.55,2.15,2.75],bands=['20–29','30+'];
const names={COMPLETE:'completions',INCOMPLETE:'incompletions',INTERCEPTION:'interceptions'};
const seedIds=new Set();
const observed=()=>({attempts:0,completions:0,incompletions:0,interceptions:0});
const count=()=>({attempts:0,completions:0,incompletions:0,interceptions:0,forecastPicks:0,forecastCatches:0,offTarget:0,offTargetPicks:0});
const record=(a,c)=>{
 a.attempts++;a[names[c.result]]++;a.forecastPicks+=c.pickRisk;a.forecastCatches+=c.catchChance;
 a.offTarget+=Number(c.offTarget);a.offTargetPicks+=Number(c.offTarget&&c.result==='INTERCEPTION');
};
const byBand=()=>Object.fromEntries(bands.map(b=>[b,count()]));
const report={design:{baseScenariosPerSplit:sizes,schemes,times,policies,minimumPickRiskGap:.08,maximumSaferPickRisk:.04,
 seedSets:splits,selection:'Same scenario/release/depth band: highest catch chance among low-risk throws vs highest pick risk, with equal or lower catch chance. No outcomes used in selection.',
 geometry:'Use no-miss forecasted catch-attempt separation, not separation only on sampled completed throws. Near rusher gap at release at least 2.5 yd is a simulator screen only.',
 actualPressure:'Nearest modeled rusher at release. Not equivalent to charted NFL QB hit.',
 auditWorkerSHA256:crypto.createHash('sha256').update(fs.readFileSync(path.join(root,'engine/simulation-worker.js'))).digest('hex')},splits:{}};
for(const split of splits){
 const out=report.splits[split]={liveWindows:0,closedWindows:0,all:byBand(),zeroForecast:byBand(),displayRoundsToZero:byBand(),openAtReleaseClosesAtCatch:byBand(),openAtReleaseStaysOpen:byBand(),catchGeometryTight:byBand(),catchGeometryOpen:byBand(),cpuSelected:Object.fromEntries(bands.map(b=>[b,observed()])),matched:{}};
 for(const band of bands)out.matched[band]={safer:count(),risky:count(),cases:0,saferOnlyCatch:0,riskyOnlyCatch:0,saferOnlyPick:0,riskyOnlyPick:0};
 for(let i=0;i<sizes;i++){
  const scheme=schemes[i%schemes.length],key=split+':'+i;assert(!seedIds.has(key));seedIds.add(key);
  const input=lab.input(lab.scenario(key,true),scheme);
  assert(!input.scenarioInfo.tracking&&!input.calledRun);
  for(const policy of policies){
   const e=worker.calculateSimulation(input,{kind:'agent-snap',policy,diagnostics:true});
   if(!Number.isFinite(e.intendedAir)||e.intendedAir<20)continue;
   const a=out.cpuSelected[e.intendedAir>=30?'30+':'20–29'];
   a.attempts++;a[names[e.result]]++;
  }

  for(const release of times){
   const probe=worker.calculateSimulation(input,{kind:'throw-probe',release,diagnostics:true});
   if(!probe.available){assert.equal(probe.candidates.length,0);out.closedWindows++;continue;}
   out.liveWindows++;assert.equal(probe.candidates.length,15);
   for(const band of bands){
    const set=probe.candidates.filter(c=>c.diagnostics.targetDepth>=20&&(c.diagnostics.targetDepth>=30)===(band==='30+'));
    for(const c of set){
     assert(names[c.result]&&c.pickRisk>=0&&c.catchChance>=0&&c.pickRisk+c.catchChance<=1+1e-9);
     record(out.all[band],c);
     if(c.pickRisk===0)record(out.zeroForecast[band],c);
     if(c.pickRisk<.005)record(out.displayRoundsToZero[band],c);
     const {forecastAttempt,releaseSeparation,pressure}=c.diagnostics;
     if(pressure>=2.5&&forecastAttempt){
      if(forecastAttempt.separation<=1.4)record(out.catchGeometryTight[band],c);
      if(forecastAttempt.separation>=3.6)record(out.catchGeometryOpen[band],c);
      if(releaseSeparation>=3&&forecastAttempt.separation<=1.4)record(out.openAtReleaseClosesAtCatch[band],c);
      if(releaseSeparation>=3&&forecastAttempt.separation>=3.6)record(out.openAtReleaseStaysOpen[band],c);
     }
    }
    const safer=set.filter(c=>c.pickRisk<=.04&&c.catchChance>0).sort((a,b)=>b.catchChance-a.catchChance||a.pickRisk-b.pickRisk)[0];
    if(!safer)continue;
    const risky=set.filter(c=>c.pickRisk-safer.pickRisk>=.08&&c.catchChance<=safer.catchChance)
     .sort((a,b)=>b.pickRisk-a.pickRisk||a.catchChance-b.catchChance)[0];
    if(!risky)continue;
    const a=out.matched[band];a.cases++;record(a.safer,safer);record(a.risky,risky);
    a.saferOnlyCatch+=Number(safer.result==='COMPLETE'&&risky.result!=='COMPLETE');
    a.riskyOnlyCatch+=Number(risky.result==='COMPLETE'&&safer.result!=='COMPLETE');
    a.saferOnlyPick+=Number(safer.result==='INTERCEPTION'&&risky.result!=='INTERCEPTION');
    a.riskyOnlyPick+=Number(risky.result==='INTERCEPTION'&&safer.result!=='INTERCEPTION');
   }
  }
 }
 assert(out.liveWindows>=sizes&&out.closedWindows>=0);
 for(const band of bands){
  assert(out.all[band].attempts>0);
  assert(out.matched[band].cases===out.matched[band].safer.attempts&&out.matched[band].cases===out.matched[band].risky.attempts);
 }
}
console.log(JSON.stringify(report,null,2));
