'use strict';
// Compare two projections against paired physical return receipts. Not NFL calibration.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..'),html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const workerSource=fs.readFileSync(path.join(root,'engine/simulation-worker.js'),'utf8');
const worker=require('../engine/simulation-worker.js'),epModel=require('../engine/recorded-epa.js');
const start=html.indexOf('function interceptionSpot('),end=html.indexOf('function calculateEPA(',start);
const epaTransition=new Function('cl',html.slice(start,end)+';return epaTransition;')((x,l,h)=>Math.max(l,Math.min(h,x)));
const bridge=workerSource.replace('const forecast=resolvePassFlight(make(),true),actual=resolvePassFlight(make());',
 'const forecast=resolvePassFlight({...make(),captureForecastReturn:true},true),actual=resolvePassFlight(make());')
 .replace('   candidates.push({receiver:i,type,pickRisk:',
 `   const sample=forecast.forecastReturnSample;
   let returnMs=0,projection=null;
   if(sample?.frame){
    const a=performance.now();
    projection=runInterception({result:'INTERCEPTION',gain:0,pickDef:sample.defender,pickPoint:sample.point,end:sample.end},sample.frame);
    returnMs=performance.now()-a;
   }
   const fields=e=>e?({result:e.result,gain:e.gain,deadReason:e.deadReason,end:e.end,returnTD:e.returnTD,returnEnd:e.returnEnd,returnYards:e.returnYards}):null;
   const actualPick=actual.result==='INTERCEPTION'?{i:actual.pickDef,point:actual.pickPoint,end:actual.end}:null;
   const audit={sample:sample?{point:sample.point,i:sample.defender,end:sample.end}:null, projection:fields(projection),
    original:sample?{result:'INTERCEPTION',target:sample.point,end:forecast.release+forecast.travel}:null,
    actualPick,actual:actualPick?fields(runInterception(actual)):null,returnMs};
   candidates.push({audit,receiver:i,type,pickRisk:`);
assert.notEqual(bridge,workerSource);
const probe=new Function('performance',bridge+'\nreturn calculateSimulation;')(performance);
const lab=require('./diverse_physics_lab.cjs').createDiverseLab(html,worker,require('./physics_self_play.cjs').createLab);
const cohorts=['Cover 1','Cover 2','Cover 3','Cover 4','Cover 0 blitz','Cover 2 Man'];
const buckets={all:{n:0,found:0,baseline:0,projection:0,same:0,noReturn:0,td:0,touchback:0},byRisk:{},byShell:{}};
const accumulate=(a,e,state)=>{a.n++;if(!e.projection)return;a.found++;
 const score=t=>epModel.record(state,epaTransition(t,state),t.end)?.value;
 const act=score(e.actual),old=score(e.original),forward=score(e.projection);
 assert.ok([act,old,forward].every(Number.isFinite));
 a.baseline+=Math.abs(act-old);a.projection+=Math.abs(act-forward);
 a.same+=Number(e.actualPick.i===e.sample.i&&Math.abs(e.actualPick.end-e.sample.end)<.05);
 a.noReturn+=e.actual.returnYards===0?1:0;a.td+=e.actual.returnTD?1:0;a.touchback+=e.actual.deadReason==='TOUCHBACK'?1:0;
};
const group=(m,k)=>m[k]??={n:0,found:0,baseline:0,projection:0,same:0,noReturn:0,td:0,touchback:0};
let attempts=0,releaseCount=0,withoutPickReturns=0,gradedParity=0;
const runtime=[],cases=Number(process.argv[2]||20);assert.ok(Number.isInteger(cases)&&cases>=10&&cases<=100);
for(let j=0;j<cases;j++)for(const scheme of cohorts){
 const q=lab.scenario('return-epa-holdout:v1:'+j+':'+scheme,true),input=lab.input(q,scheme);
 const state={down:['','1st','2nd','3rd','4th'].indexOf(input.s[1]),need:input.s[2],spot:input.s[3],clock:{quarter:j%4+1,seconds:[8,27,95,450,890][Math.floor(j/4)%5]}};
 for(const release of [.85,1.35,2.0,2.65]){
  const job={kind:'throw-probe',release},row=probe(input,job);
  if(!row.available)continue;releaseCount++;runtime.push(row.candidates.reduce((n,x)=>n+x.audit.returnMs,0));
  // Probability and flight execution also agree with the normal production probe.
  if(j<2){const old=worker.calculateSimulation(input,job);assert.deepEqual(old.candidates,row.candidates.map(({audit,...rest})=>rest));gradedParity+=old.candidates.length;}
  for(const r of row.candidates){attempts++;const e=r.audit;
   if(r.result!=='INTERCEPTION')continue;
   if(!e.actual.returnYards)withoutPickReturns++;
   accumulate(buckets.all,e,state);
   accumulate(group(buckets.byRisk,r.pickRisk<.15?'under 15%':'15%+'),e,state);
   accumulate(group(buckets.byShell,scheme),e,state);
  }
 }
}
const summary=a=>({actualPicks:a.n,matchedForecast:a.found,sameDefenderAndTime:a.same,baselineMAE:a.baseline/a.found,returnMAE:a.projection/a.found,pickSixes:a.td,touchbacks:a.touchback});
const r=buckets.all;
assert(r.found>=100,'Not enough matched returns');
assert(r.projection<r.baseline,'No pooled conditional EPA improvement');
const sort=runtime.sort((a,b)=>a-b);
console.log(JSON.stringify({attempts,releaseCount,withoutPickReturns,gradedParity,conditionalEPA:summary(r),byRisk:Object.fromEntries(Object.entries(buckets.byRisk).map(([k,a])=>[k,summary(a)])),byShell:Object.fromEntries(Object.entries(buckets.byShell).map(([k,a])=>[k,summary(a)])),nodeReturnCPUms:{median:sort[Math.floor(sort.length*.5)],p95:sort[Math.floor(sort.length*.95)],max:sort.at(-1)}},null,2));
