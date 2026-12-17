'use strict';
// Offline only: compare the nominal pass path to a fixed miss-branch mixture.
// Worlds and probability math are committed as fixtures; no live tuning or NFL claim.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..'),html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const workerText=fs.readFileSync(path.join(root,'engine/simulation-worker.js'),'utf8'),worker=require('../engine/simulation-worker.js');
const before='   candidates.push({receiver:i,type,pickRisk:';
assert.equal(workerText.split(before).length,2);
const trialText=workerText.replace(before,`   const missStart=performance.now();
   // Two equal-probability magnitude strata and both signs; no realized seed is read.
   let missRisk=0;
   const prototype=make(),dx=prototype.target.x-prototype.from.x,dz=prototype.target.z-prototype.from.z,length=Math.hypot(dx,dz)||1;
   for(const q of [.25,.75])for(const sign of [-1,1]){
    const miss=.85+Math.pow(q,1.6)*3.3,e=make();
    e.target=P(e.target.x+sign*dz/length*miss,e.target.z-sign*dx/length*miss);
    e.offTarget=true;e.reactions=passReactions(e.release,e.travel,e.target);
    missRisk+=resolvePassFlight(e,true).forecastRisk/4;
   }
   const execution=forecast.executionChance,mixture=execution*forecast.forecastRisk+(1-execution)*missRisk;
   const audit={mixture,missRisk,execution,pressure,cpuMs:performance.now()-missStart};
   candidates.push({audit,receiver:i,type,pickRisk:`);
const probe=new Function('performance',trialText+';return calculateSimulation;')(performance);
const lab=require('./diverse_physics_lab.cjs').createDiverseLab(html,worker,require('./physics_self_play.cjs').createLab);
const sets=['holdout-red-v1','holdout-blue-v1'];
const schemes=['Cover 1','Cover 2','Cover 3','Cover 4','Cover 0 blitz','Cover 2 Man'];
const per=Number(process.argv[2]||18);assert.ok(Number.isInteger(per)&&per>=12&&per<=100);
const result={schema:1,base:'a6184342ef04',design:{sets,casesPerCoverage:per,schemes,releases:[.85,1.35,2.0,2.65],missMagnitudesQuantiles:[.25,.75],signs:[-1,1]},data:{},deploy:false};
const empty=()=>({n:0,picks:0,predBase:0,predNew:0,brierBase:0,brierNew:0,logBase:0,logNew:0,zero:0,zeroPicks:0,zeroOffTargetPicks:0,zeroPicksResolved:0,zeroNonPicksAboveOnePct:0,stillZeroNewPicks:0});
const add=(a,r)=>{
 const y=Number(r.result==='INTERCEPTION'),p=r.pickRisk,q=r.audit.mixture;
 assert.ok([p,q].every(x=>Number.isFinite(x)&&x>=0&&x<=1));
 const log=(v)=>-Math.log(Math.max(1e-6,y?v:1-v));
 a.n++;a.picks+=y;a.predBase+=p;a.predNew+=q;a.brierBase+=(y-p)**2;a.brierNew+=(y-q)**2;a.logBase+=log(p);a.logNew+=log(q);
 if(p===0){a.zero++;a.zeroPicks+=y;a.zeroOffTargetPicks+=Number(y&&r.offTarget);a.zeroPicksResolved+=Number(y&&q>0);a.zeroNonPicksAboveOnePct+=Number(!y&&q>=.01);}
 a.stillZeroNewPicks+=Number(y&&q===0);
};
const pack=a=>({...a,predBase:a.predBase/a.n,predNew:a.predNew/a.n,brierBase:a.brierBase/a.n,brierNew:a.brierNew/a.n,logBase:a.logBase/a.n,logNew:a.logNew/a.n});
function band(clusters){
 // Paired resampling across whole scenario worlds, not candidate throws from one snap.
 const draws=[];let seed=7053;
 for(let j=0;j<1600;j++){
  let n=0,sum=0;
  for(let i=0;i<clusters.length;i++){seed=(Math.imul(1664525,seed)+1013904223)>>>0;const a=clusters[seed%clusters.length];n+=a.n;sum+=a.brierNew-a.brierBase;}
  draws.push(sum/n);
 }
 draws.sort((a,b)=>a-b);return [draws[40],draws[1559]];
}
for(const set of sets){
 const all=empty(),pressure=empty(),clean=empty(),offTarget=empty(),worlds=[],costs=[];
 let parity=0,releases=0,riskDelta=.0;
 for(let i=0;i<per;i++)for(const scheme of schemes){
  const world=empty(),q=lab.scenario('miss-branch:'+set+':'+i+':'+scheme,true),input=lab.input(q,scheme);
  for(const release of result.design.releases){
   const job={kind:'throw-probe',release},row=probe(input,job);
   if(!row.available)continue;
   releases++;costs.push(row.candidates.reduce((x,r)=>x+r.audit.cpuMs,0));
   if(i===0){assert.deepEqual(worker.calculateSimulation(input,job).candidates,row.candidates.map(({audit,...other})=>other));parity+=row.candidates.length;}
   for(const r of row.candidates){add(all,r);add(world,r);add(r.audit.pressure<2.5?pressure:clean,r);if(r.offTarget)add(offTarget,r);riskDelta+=Math.abs(r.pickRisk-r.audit.mixture);}
  }
  if(world.n)worlds.push(world);
 }
 costs.sort((a,b)=>a-b);
 const ci=band(worlds);
 result.data[set]={releases,worlds:worlds.length,parity,all:pack(all),underPressure:pack(pressure),openPocket:pack(clean),realizedOffTarget:pack(offTarget),meanAbsRiskChange:riskDelta/all.n,pairedBrierDelta95:ci,nodeExtraMsPerRelease:{median:costs[Math.floor(costs.length*.5)],p95:costs[Math.floor(costs.length*.95)]},
 gate:{brierImproves:ci[1]<0,pressureBrierImproves:pressure.brierNew<pressure.brierBase,openPocketBrierNoWorse:clean.brierNew<=clean.brierBase,missedZeroPicksLower:all.stillZeroNewPicks<all.zeroPicks,liveLatencyVerified:false}};
 if(!all.n||!all.zeroPicks)throw Error('Insufficient holdout');
}
console.log(JSON.stringify(result,null,2));
