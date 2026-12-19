'use strict';
// Matched commands, throw styles, receivers, release clocks, and seeds in both arms.
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const {fixture}=require('./open_pocket_audit.cjs');
const root=path.join(__dirname,'..'),source=fs.readFileSync(path.join(root,'engine/simulation-worker.js'),'utf8');
const load=s=>{const m={exports:{}};new Function('module',s)(m);return m.exports;};
const sweep=process.argv.includes('--broad');
const needle='if(cleanWindow)chance=routineCatchChance(chance,nearest,reach,z,RECEIVERS[e.i][2]);';
const gapGate=sweep?'e.pressure<2.5':'e.pressure<2.5&&releaseGap>=2.2';
const alt=`if(cleanWindow||difficulty>1.05&&extended&&side!==0&&scenarioInfo?.playerRollout===true&&!scenarioInfo?.tracking&&e.release>=ex&&!e.offTarget&&${gapGate}&&e.target.z>=0&&e.target.z<=18&&nearest>=4.5&&reach<=.85&&z>=1.15&&z<=2.30&&playersAtReleaseOpen)chance=routineCatchChance(chance,nearest,reach,z,RECEIVERS[e.i][2]);`;
const pre='let cleanWaitUntil=null,routineWaitStart=null;';
assert(source.includes(needle)&&source.includes(pre));
const variant=source.replace(pre,'const playersAtReleaseOpen=players.cv.concat(players.ru).every(d=>dist(d,players.rx[e.i])>=3);\n '+pre).replace(needle,alt);
const a=load(source),b=load(variant);
function inputCases(base,i){
 const ex=[.62,.87,1.15][i%3],side=i%2?1:-1;
 const rollout={...base,extended:true,ex,side,scenarioInfo:{...base.scenarioInfo,playerRollout:true}};
 return [[base,ex+.50,'pocket'],[{...rollout,side:0},ex+.65,'stepup'],...[.16,.47,.83,1.23].map(dt=>[rollout,ex+dt,'rollout'])];
}
function bucket(raw,eff){return raw>=2.5?'clean':eff>=2.2?'screened':'pressured';}
function run(cases,name){
 const stats={},pairs=[];let dead=0;
 const add=k=>stats[k]??={n:0,complete:0,picks:0,miss:0,reachable:0,routine:0,routineDrops:0,changedOdds:0,gains:0,losses:0};
 for(const [input,release,mode] of cases){
  const job={kind:'throw-probe',release,diagnostics:true},x=a.calculateSimulation(input,job),y=b.calculateSimulation(input,job);
  assert.deepEqual([x.available,x.contactTime,x.limit,x.candidates.length],[y.available,y.contactTime,y.limit,y.candidates.length]);
  if(!x.available){dead++;continue;}
  for(let j=0;j<x.candidates.length;j++){
   const u=x.candidates[j],v=y.candidates[j],d=u.diagnostics,f=d.forecastAttempt,m=d.actualAttempt,n=v.diagnostics.actualAttempt;
   const band=bucket(d.pressure,d.releaseGap),window=d.releaseSeparation>=3&&d.targetDepth>=0&&d.targetDepth<=18;
   const routine=p=>!!p&&p.separation>=4.5&&p.reach<=.85&&p.height>=1.15&&p.height<=2.3;
   const eligible=mode==='rollout'&&input.difficulty>1.05&&window&&band!=='clean'&&(sweep||band==='screened');
   assert.equal(u.offTarget,v.offTarget);assert.equal(u.pickRisk,v.pickRisk);
   assert.equal(d.executionChance,v.diagnostics.executionChance);
   assert.deepEqual(u.contact,v.contact);
   assert.deepEqual(m&&[m.elapsed,m.reach,m.separation,m.height],n&&[n.elapsed,n.reach,n.separation,n.height]);
   if(!eligible||!routine(f)&&!(routine(m)&&!u.offTarget))assert.deepEqual(u,v);
   const changed=u.result!==v.result;
   if(changed){assert(eligible&&routine(m)&&!u.offTarget&&u.result==='INCOMPLETE'&&v.result==='COMPLETE');pairs.push({seed:input.seedPlay,concept:input.s[0],cover:input.s[5],at:release,receiver:u.receiver,type:u.type,pressure:d.pressure,effectiveGap:d.releaseGap,chance:[m.chance,n.chance]});}
   for(const key of [mode+'/'+band,...(window?[mode+'/'+band+'/open-short']:[])]){
    const g=add(key);g.n++;g.complete+=u.result==='COMPLETE';g.picks+=u.result==='INTERCEPTION';
    g.miss+=u.offTarget;g.reachable+=d.forecastReachable;
    g.routine+=Number(!u.offTarget&&routine(m));g.routineDrops+=Number(!u.offTarget&&routine(m)&&u.result==='INCOMPLETE');
    g.changedOdds+=u.catchChance!==v.catchChance;g.gains+=changed&&v.result==='COMPLETE';g.losses+=changed&&u.result==='COMPLETE';
   }
  }
 }
 return {name,scheduled:cases.length,dead,stats,pairs};
}
const sets=(process.argv.includes('--daily-only')?[]:[230195,451127,671369]).map(seed=>run(Array.from({length:64},(_,i)=>{
 const base=fixture(i,seed);base.blockRatings=Array(5).fill([-.45,0,.30][Math.floor(i/4)%3]);
 base.difficulty=i%13===0?1:1.13;if(i%7===0)base.RECEIVERS[1][2]=65;if(i%11===0)base.s[3]=12;
 return inputCases(base,i);
}).flat(),seed));
const daily=process.argv.find(x=>x.endsWith('.json'));
if(daily){const records=JSON.parse(fs.readFileSync(daily,'utf8')); sets.push(run(records.filter(r=>!r.calledRun&&r.passStyle==='standard'&&!r.scenarioInfo?.tracking).flatMap((r,i)=>inputCases(r,i)),'Daily Five browser-origin scenarios'));}
console.log(JSON.stringify({gate:sweep?'all pressure':'blocked lane only',sets},null,2));
