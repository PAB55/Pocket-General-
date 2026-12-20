'use strict';
// Research-only mixture of the game's existing nominal and off-target flights.
const fs=require('node:fs'),assert=require('node:assert/strict');
const {performance}=require('node:perf_hooks');
const source=fs.readFileSync(require.resolve('../engine/simulation-worker.js'),'utf8');
const load=s=>{const m={exports:{}};new Function('module',s)(m);return m.exports;};
function replace(s,a,b){assert.equal(s.split(a).length,2);return s.replace(a,b);}
const resolution=' const intendedDepth=(e.intendedTarget??e.target).z;';
const overlay=` if(forecast&&Number.isFinite(e.auditAimOffset)){
  const dx=e.target.x-e.from.x,dz=e.target.z-e.from.z,len=Math.hypot(dx,dz)||1;
  e.intendedTarget={...e.target};
  e.target=P(e.target.x+dz/len*e.auditAimOffset,e.target.z-dx/len*e.auditAimOffset);
  e.reactions=passReactions(e.release,e.travel,e.target);e.offTarget=true;
 }
`;
const pre='const forecast=resolvePassFlight(make(),true),actual=resolvePassFlight(make());';
const apply=`const forecast=resolvePassFlight(make(),true);
   const missStart=performance.now(),p=forecast.executionChance;
   const misses=[.25,.75].flatMap(q=>[-1,1].map(sign=>resolvePassFlight({...make(),auditAimOffset:sign*(.85+3.3*Math.pow(q,1.6))},true)));
   const auditMissWork=performance.now()-missStart;
   const branch=f=>[Math.min(1-f.forecastRisk,f.forecastCatch/f.executionChance),f.forecastRisk];
   const nominal=branch(forecast),auditOdds=[0,1].map(k=>p*nominal[k]+(1-p)*misses.reduce((s,m)=>s+branch(m)[k],0)/misses.length);
   const actual=resolvePassFlight(make());`;
const variant=replace(replace(replace(source,resolution,overlay+resolution),pre,apply),'candidates.push({receiver:i,type,pickRisk:forecast.forecastRisk','candidates.push({auditOdds,auditMissWork,receiver:i,type,pickRisk:forecast.forecastRisk');
const a=load(source),b=load(variant);
for(const file of process.argv.slice(2)){
 const cases=JSON.parse(fs.readFileSync(file,'utf8'));
 const groups={},examples=[],times=[];let n=0,dead=0,branchTime=0;
 for(const x of cases){
  if(x.calledRun||x.passStyle!=='standard'||x.scenarioInfo?.tracking||x.extended)continue;
  for(const release of [.82,1.19,1.55,2.07]){
   const job={kind:'throw-probe',release,diagnostics:true},one=a.calculateSimulation(x,job);
   const two=b.calculateSimulation(x,job);
   assert.deepEqual([one.available,one.limit,one.candidates.length],[two.available,two.limit,two.candidates.length]);
   if(!one.available){dead++;continue;}
   let time=0;
   for(let j=0;j<one.candidates.length;j++){
    const p=one.candidates[j],{auditOdds:odds,auditMissWork:ms,...baseline}=two.candidates[j];
    assert.deepEqual(p,baseline);n++;time+=ms;
    const before=[p.catchChance,p.pickRisk],y=[+(p.result==='COMPLETE'),+(p.result==='INTERCEPTION')],d=p.diagnostics;
    assert(odds.every(v=>Number.isFinite(v)&&v>=0&&v<=1)&&odds[0]+odds[1]<=1+1e-9);
    const open=d.pressure>=2.5&&d.releaseSeparation>=3&&d.targetDepth>=0&&d.targetDepth<=18;
    const pressure=d.pressure<2.5,short=d.targetDepth>=0&&d.targetDepth<=18;
    const bucket=[p.type,open?'open-short':pressure?'pressured':short?'tight-short':'other-depth'];
    for(const key of ['all',...bucket,typeof x.day==='number'?'day-'+x.day:'synthetic']){
     const g=groups[key]??={n:0,events:[0,0],predicted:[[0,0],[0,0]],brier:[[0,0],[0,0]],zeroPickReal:[0,0],zeroCatchReal:[0,0],supportGained:0,supportLost:0};
     g.n++; for(let k=0;k<2;k++){
      g.events[k]+=y[k];g.predicted[0][k]+=before[k];g.predicted[1][k]+=odds[k];
      g.brier[0][k]+=(before[k]-y[k])**2;g.brier[1][k]+=(odds[k]-y[k])**2;
     }
     g.zeroPickReal[0]+=before[1]===0&&y[1];g.zeroPickReal[1]+=odds[1]===0&&y[1];
     g.zeroCatchReal[0]+=before[0]===0&&y[0];g.zeroCatchReal[1]+=odds[0]===0&&y[0];
     g.supportGained+=before[1]===0&&odds[1]>0;g.supportLost+=before[1]>0&&odds[1]===0;
    }
    if(y[1]&&before[1]===0&&examples.length<16)examples.push({day:x.day,snap:x.snap,concept:x.s[0],release,type:p.type,receiver:p.receiver,offTarget:p.offTarget,was:before[1],now:odds[1]});
   }
   times.push(time);branchTime+=time;
  }
 }
 for(const g of Object.values(groups)){
  g.predicted=g.predicted.map(a=>a.map(s=>s/g.n));
  g.brier=g.brier.map(a=>a.map(s=>s/g.n));
 }
 times.sort((a,b)=>a-b);
 console.log(JSON.stringify({file,n,dead,meanAdditionalMsPerAvailableRelease:branchTime/times.length,p95AdditionalMs:times[Math.floor(.95*(times.length-1))],groups,examples}));
}
