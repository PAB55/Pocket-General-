'use strict';
// Instrument the real manual-rollout route selector without editing game assets.
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const {fixture}=require('./open_pocket_audit.cjs');
const source=fs.readFileSync(path.join(__dirname,'../engine/simulation-worker.js'),'utf8');
const needle='p.drill={target:best.target,until:time+.70+(i%3)*.09,role};return best.target;';
assert(source.includes(needle));
const traced=source.replace(needle,`if(player&&role==='outlet'&&!p.drill)journal({time:time-ex,index:i,side,receiver:{x:p.x,z:p.z},start:{x:start.x,z:start.z},q:{x:q.x,z:q.z},target:best.target,anchor,clearance:Math.min(...delayed.cv.map(d=>dist(d,best.target)),...delayed.ru.map(d=>dist(d,best.target)+1)),lane:Math.min(...delayed.cv.concat(delayed.ru).map(d=>lane(d,q,best.target)))});
 `+needle);
const load=(s,journal)=>{const m={exports:{}};new Function('module','journal',s)(m,journal);return m.exports;};
const base=load(source);let trace=[];
const instrumented=load(traced,r=>trace.push(r));
function plan(f,i){
 const ex=[.72,.95,1.22][i%3],side=(i%2?1:-1)*(f.mir||1);
 return {...f,extended:true,ex,side,scenarioInfo:{...f.scenarioInfo,playerRollout:true}};
}
const summarize=(rows,k)=>({cases:rows.length,meanLateralTarget:rows.reduce((s,r)=>s+r.target.x*r.side,0)/Math.max(rows.length,1),movedInward:rows.filter(r=>(r.receiver.x-r.target.x)*r.side>=2).length,movedInwardFour:rows.filter(r=>(r.receiver.x-r.target.x)*r.side>=4).length,movedOutward:rows.filter(r=>(r.target.x-r.receiver.x)*r.side>=2).length,meanTargetDistance:rows.reduce((s,r)=>s+Math.hypot(r.target.x-r.receiver.x,r.target.z-r.receiver.z),0)/Math.max(rows.length,1),viableAtLeastOnce:rows.filter(r=>r.firstViable!==null).length,viableBy70:rows.filter(r=>r.firstViable!==null&&r.firstViable<=.70).length,deadBefore70:rows.filter(r=>r.latestAccessible<.70).length});
const viable=c=>c?.type!=='lob'&&c?.diagnostics.forecastReachable&&c.diagnostics.targetDepth>=0&&c.diagnostics.targetDepth<=10&&c.diagnostics.forecastCatchSeparation>=2.5&&c.catchChance>=.60&&c.pickRisk<=.06;
function run(fixtures,label){
 let noOutlet=0;const rows=[];
 for(const [i,f] of fixtures.entries()){
  const input=plan(f,i);trace=[];
  const trajectory=instrumented.calculateSimulation(input);
  assert.deepEqual(trajectory,base.calculateSimulation(input),'instrumentation does not change the simulation');
  assert(trace.length<=1);
  if(!trace.length){noOutlet++;continue;}
  const r=trace[0],deltas=[.35,.55,.70,.85,1.05];
  let firstViable=null,latestAccessible=0;
  for(const dt of deltas){
   const p=base.calculateSimulation(input,{kind:'throw-probe',release:input.ex+dt,diagnostics:true});
   if(!p.available)continue;latestAccessible=dt;
   if(firstViable===null&&p.candidates.some(c=>c.receiver===r.index&&viable(c)))firstViable=dt;
  }
  rows.push({...r,label,latestAccessible,firstViable,seed:input.seedPlay,concept:input.s[0],cover:input.s[5]});
 }
 const groups={all:rows,outside:rows.filter(r=>r.receiver.x*r.side>=10),inside:rows.filter(r=>r.receiver.x*r.side<10),outsidePulledIn:rows.filter(r=>r.receiver.x*r.side>=10&&(r.receiver.x-r.target.x)*r.side>=4),outsideNotPulledIn:rows.filter(r=>r.receiver.x*r.side>=10&&(r.receiver.x-r.target.x)*r.side<4)};
 return {label,noOutlet,groups:Object.fromEntries(Object.entries(groups).map(([key,rows])=>[key,summarize(rows)])),rows};
}
const runs=(process.argv.includes('--daily-only')?[]:[839617,177059,991017]).map(seed=>run(Array.from({length:36},(_,i)=>{
 const f=fixture(i,seed);f.blockRatings=Array(5).fill([-.4,0,.25][Math.floor(i/4)%3]);if(i%3===0)f.mir=-1;if(i%9===0)f.s[3]=92;if(i%7===0)f.protection.extra=1;return f;
}),seed));
const data=process.argv.find(x=>x.endsWith('.json'));
if(data)runs.push(run(JSON.parse(fs.readFileSync(data,'utf8')).filter(f=>!f.calledRun&&f.passStyle==='standard'&&!f.scenarioInfo?.tracking),'Daily Five browser-origin setups'));
console.log(JSON.stringify({scope:'Trace only; fixed clocks and the prior outlet timing audit viable-throw criteria.',runs},null,2));
