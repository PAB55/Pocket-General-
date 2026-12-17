'use strict';
// Correlated same-seed synthetic throws; measures the specific approach, not calibrated NFL rates.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {fixture}=require('./open_pocket_audit.cjs');
function stock(s){
 return s.replace(/^ \/\/ For clean, on-target passes[^\n]*\n const cleanWindow=[^]*?;\n/m,'')
  .replace(/^ let cleanWaitUntil=null;\n/m,'')
  .replace(/^    if\(cleanWindow&&nearest>=4\.2[^]*?^    if\(!stillClosing\)\{\n/m,'')
  .replace(/^    }\n(   }\n  }\n  if\(z<=0&&elapsed>0\))/m,'$1');
}
function load(s){const m={exports:{}};new Function('module',s)(m);return m.exports;}
function run(base,trial,seed){
 const total={seed,n:0,rechecks:0,betterReach:0,baselineReach:0,candidateReach:0,baselineComplete:0,candidateComplete:0,basePicks:0,newPicks:0,gains:0,losses:0,forecastChanged:0,nonEligibleOutcomesChanged:0};
 for(let i=0;i<72;i++)for(const release of [.92,1.19,1.75]){
  const input=fixture(i,seed);
  if(i%6===2){input.extended=true;input.ex=.7;input.side=1;input.scenarioInfo.playerRollout=true;}
  if(i%6===4)input.difficulty=1;
  if(i%12===0)input.s[3]=6;
  const job={kind:'throw-probe',release,diagnostics:true};
  const u=base.calculateSimulation(input,job),v=trial.calculateSimulation(input,job);
  assert.equal(u.available,v.available);if(!u.available)continue;
  for(let j=0;j<u.candidates.length;j++){
   const a=u.candidates[j],b=v.candidates[j],d=a.diagnostics,x=d.actualAttempt,y=b.diagnostics.actualAttempt;
   total.n++;total.basePicks+=a.result==='INTERCEPTION';total.newPicks+=b.result==='INTERCEPTION';
   total.baselineComplete+=a.result==='COMPLETE';total.candidateComplete+=b.result==='COMPLETE';
   assert.equal(a.offTarget,b.offTarget);assert.equal(d.executionChance,b.diagnostics.executionChance);
   const possible=x&&!input.extended&&!a.offTarget&&input.difficulty>1.05&&d.pressure>=2.5&&d.releaseSeparation>=3&&d.targetDepth>=0&&d.targetDepth<=18&&x.separation>=4.2&&x.reach>1.0&&x.elapsed<d.travel-.03;
   if(!possible)assert.deepEqual([a.result,a.contact,x],[b.result,b.contact,y]);
   if(a.catchChance!==b.catchChance)total.forecastChanged++;
   if(x?.elapsed!==y?.elapsed){
    assert(possible);total.rechecks++;
    if(y){assert(y.elapsed>x.elapsed&&y.elapsed-x.elapsed<=1/60+1e-8);total.betterReach+=y.reach<x.reach;total.baselineReach+=x.reach;total.candidateReach+=y.reach;}
   }
   if(a.result!=='COMPLETE'&&b.result==='COMPLETE'){assert(possible);total.gains++;}
   if(a.result==='COMPLETE'&&b.result!=='COMPLETE'){assert(possible);total.losses++;}
  }
 }
 assert(total.rechecks>0&&total.betterReach/total.rechecks>=.90);
 assert.equal(total.basePicks,total.newPicks);
 return total;
}
if(require.main===module){
 const root=path.join(__dirname,'..'),s=require('./routine_catch_test.cjs').previous(fs.readFileSync(path.join(root,'engine','simulation-worker.js'),'utf8'));
 const results=[902011,917041].map(seed=>run(load(stock(s)),load(s),seed));
 assert(results.every(r=>r.gains>=r.losses)&&results.some(r=>r.gains>r.losses));
 console.log(JSON.stringify({results,unchangedOutcomesOutsideWindow:true},null,2));
}
module.exports={stock};
