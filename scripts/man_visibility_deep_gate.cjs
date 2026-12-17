'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const MAN=['Cover 0 blitz','Cover 1','Cover 2 Man'],ZONE=['Cover 2','Cover 3','Tampa 2'],POLICIES=['balanced','vertical','patient','late'];
const ROOT=path.join(__dirname,'..');
function run(scheme,baseFile){
 assert(MAN.concat(ZONE).includes(scheme));
 const base=require(path.resolve(baseFile)),candidate=require('../engine/simulation-worker.js');
 const lab=require('./diverse_physics_lab.cjs').createDiverseLab(fs.readFileSync(path.join(ROOT,'index.html'),'utf8'),base,require('./physics_self_play.cjs').createLab);
 const clusters=[];
 for(let i=0;i<(MAN.includes(scheme)?180:30);i++){
  const q=lab.scenario('man-visibility-short-only-holdout-v2:20261217:'+scheme+':'+i,true),u=lab.input(q,scheme);
  const rows=POLICIES.map(policy=>{
   const job={kind:'agent-snap',policy,diagnostics:true},a=base.calculateSimulation(u,job),b=candidate.calculateSimulation(u,job);
   assert.equal(a.contactTime,b.contactTime);
   if(ZONE.includes(scheme))assert.deepEqual(a,b);
   return [a,b].map(z=>{
    assert(Number.isFinite(z.epa)&&Number.isFinite(z.gain));
    if(z.result==='COMPLETE')assert(Math.abs(z.completedAir+z.yac-z.gain)<.001);
    return [z.result,Number.isFinite(z.intendedAir)?z.intendedAir:null,z.epa];
   });
  });
  clusters.push(rows);
 }
 return {scheme,clusters};
}
function stats(rows){
 const n=rows.length,summary=[{},{}];
 for(const [j,o] of summary.entries()){
  o.snaps=n;o.epa=0;o.picks=0;o.complete=0;o.deep=0;o.deepComplete=0;o.intermediate=0;o.intermediateComplete=0;
  for(const row of rows){const [result,air,epa]=row[j],complete=+(result==='COMPLETE');o.epa+=epa;o.picks+=+(result==='INTERCEPTION');o.complete+=complete;
   if(air!==null&&air>=20){o.intermediate++;o.intermediateComplete+=complete;}
   if(air!==null&&air>=30){o.deep++;o.deepComplete+=complete;}
  }
  o.epa=+(o.epa/n).toFixed(5);o.deepPer100=+(100*o.deepComplete/n).toFixed(5);
  o.deepCompletionPct=o.deep?+(100*o.deepComplete/o.deep).toFixed(5):null;
 }
 return summary;
}
function pairedDeep(clusters){
 return clusters.map(x=>x.reduce((n,row)=>n+Number(row[1][1]>=30&&row[1][0]==='COMPLETE')-Number(row[0][1]>=30&&row[0][0]==='COMPLETE'),0));
}
function merge(files){
 const input=files.map(f=>JSON.parse(fs.readFileSync(f,'utf8')));
 assert.deepEqual(input.map(x=>x.scheme).sort(),MAN.concat(ZONE).sort());
 for(const a of input){assert.equal(a.clusters.length,MAN.includes(a.scheme)?180:30);assert(a.clusters.every(c=>c.length===POLICIES.length));}
 const scenarios=groups=>input.filter(a=>groups.includes(a.scheme));
 const man=scenarios(MAN),zone=scenarios(ZONE),flatten=x=>x.flatMap(a=>a.clusters.flat());
 const n=flatten(man).length, samples=[],repeat=10000;let seed=801440273;
 const random=()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return (seed>>>0)/4294967296;};
 const diffs=man.map(x=>pairedDeep(x.clusters)),point=100*diffs.flat().reduce((a,b)=>a+b,0)/n;
 for(let i=0;i<repeat;i++){let total=0;for(const d of diffs)for(let j=0;j<d.length;j++)total+=d[Math.floor(random()*d.length)];samples.push(100*total/n);}
 samples.sort((a,b)=>a-b);
 const bounds=[samples[Math.floor(.05*repeat)],samples[Math.ceil(.95*repeat)-1]],m=stats(flatten(man)),z=stats(flatten(zone)),minDepth=Math.min(m[0].deep,m[1].deep);
 const gates={pointNotHigher:point<=0,oneSidedUpperAtMostOnePer100:bounds[1]<=1,atLeast100DeepAttemptsPerArm:minDepth>=100,
  conditionalIncreaseAtMostTwoPoints:m[0].deepCompletionPct!==null&&m[1].deepCompletionPct!==null&&m[1].deepCompletionPct-m[0].deepCompletionPct<=2,
  picksDropAtMostOnePer100:100*(m[0].picks-m[1].picks)/n<=1,exactZoneParity:JSON.stringify(z[0])===JSON.stringify(z[1])};
 return {versions:['V6.95','V6.96'],seedPrefix:'man-visibility-short-only-holdout-v2:20261217',policies:POLICIES,matchedSnaps:n+flatten(zone).length,
  man:m,zone:z,deepPrimary:{pointPer100:point,bootstrap5th:bounds[0],oneSided95Upper:bounds[1],resamples:repeat,cluster:'scenario within defense scheme'},
  verdict:Object.values(gates).every(Boolean)?'pass':'hold',gates,byScheme:Object.fromEntries(input.map(a=>[a.scheme,stats(a.clusters.flat())])),
  byPolicy:Object.fromEntries(POLICIES.map((p,i)=>[p,stats(man.flatMap(a=>a.clusters.map(c=>c[i])))]))};
}
if(require.main===module){
 const [command,...args]=process.argv.slice(2);
 if(command==='run')console.log(JSON.stringify(run(...args)));
 else if(command==='merge')console.log(JSON.stringify(merge(args),null,2));
 else throw Error('Use run <scheme> <baseline-worker> or merge <six reports>');
}
module.exports={merge,run};
