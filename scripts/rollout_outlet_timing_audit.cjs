'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const {fixture}=require('./open_pocket_audit.cjs');
const root=path.join(__dirname,'..'),source=fs.readFileSync(path.join(root,'engine/simulation-worker.js'),'utf8'),main=fs.readFileSync(path.join(root,'index.html'),'utf8');
const load=s=>{const m={exports:{}};new Function('module',s)(m);return m.exports;};
const needle='p.drill={target:best.target,until:time+.70+(i%3)*.09,role};return best.target;';
const candidate='p.drill={target:best.target,until:time+(player&&role===\'outlet\'&&time-ex<.65?.36:.70+(i%3)*.09),role};return best.target;';
assert(source.includes(needle)&&main.includes(needle));
const baseline=load(source),change=load(source.replace(needle,candidate));
const s=source.slice(source.indexOf('function scrambleRoles('),source.indexOf('// The saved frame at the rollout command'));
const roles=new Function(s+'return scrambleRoles;')();
const shortSafe=c=>c&&c.type!=='lob'&&c.diagnostics.forecastReachable&&c.diagnostics.targetDepth>=0&&c.diagnostics.targetDepth<=10&&c.diagnostics.forecastCatchSeparation>=2.5&&c.catchChance>=.60&&c.pickRisk<=.06;
const clearShort=r=>r.available&&r.candidates.some(shortSafe);
function plan(f,i){
 const command=[.72,.95,1.22][i%3],side=(i%2?1:-1)*(f.mir||1);
 const normal={...f,extended:false,ex:0,side:0};
 const roll={...normal,extended:true,ex:command,side,scenarioInfo:{...f.scenarioInfo,playerRollout:true}};
 return {normal,roll,command,side};
}
function audit(fixtures,label){
 const counts={label,snaps:fixtures.length,earlyDead:0,controls:0,rollChoices:0,outletChoices:0,otherChoices:0,changedOtherCompletions:0,outletOutcomeGains:0,outletOutcomeLosses:0,outletPickGain:0,outletPickLoss:0,allPickGain:0,allPickLoss:0,leases:0,outletOnlyBefore:0,outletOnlyAfter:0,newOutletWindows:0,lostOutletWindows:0,anyBefore:0,anyAfter:0,anyGains:0,anyLosses:0,deadBefore:0,deadAfter:0,examples:[]};
 const key=c=>c.receiver+'/'+c.type;
 for(const [i,f] of fixtures.entries()){
  const {normal,roll,command,side}=plan(f,i),at=Math.floor(command*60+1e-8),inputStart=baseline.calculateSimulation(normal);
  if(inputStart.limit<=command){counts.earlyDead++;continue;}
  const aSim=baseline.calculateSimulation(roll),bSim=change.calculateSimulation(roll);
  assert.deepEqual(aSim.sim.slice(0,at+1),bSim.sim.slice(0,at+1));
  const origin=aSim.sim[at],eligible=[0,1,2,3,4].filter(j=>!(j===4&&roll.protection.extra>=1||j===2&&roll.protection.extra>=2));
  const outlet=Number(Object.entries(roles(origin.rx,eligible,side,true)).find(([,r])=>r==='outlet')[0]);
  for(const input of [normal,{...roll,scenarioInfo:{...f.scenarioInfo,playerRollout:false}}]){
   const job={kind:'throw-probe',release:command+.63,diagnostics:true},a=baseline.calculateSimulation(input,job),b=change.calculateSimulation(input,job);
   assert.deepEqual(a,b);counts.controls+=a.candidates.length;
  }
  for(const delta of [.35,.55,.75,.95,1.15]){
   const release=command+delta,job={kind:'throw-probe',release,diagnostics:true},a=baseline.calculateSimulation(roll,job),b=change.calculateSimulation(roll,job);
   counts.leases++;counts.deadBefore+=!a.available;counts.deadAfter+=!b.available;
   const goodA=a.candidates.some(c=>c.receiver===outlet&&shortSafe(c)),goodB=b.candidates.some(c=>c.receiver===outlet&&shortSafe(c));
   counts.outletOnlyBefore+=goodA;counts.outletOnlyAfter+=goodB;counts.newOutletWindows+=!goodA&&goodB;counts.lostOutletWindows+=goodA&&!goodB;
   const anyA=clearShort(a),anyB=clearShort(b);counts.anyBefore+=anyA;counts.anyAfter+=anyB;counts.anyGains+=!anyA&&anyB;counts.anyLosses+=anyA&&!anyB;
   if(goodA!==goodB&&counts.examples.length<16)counts.examples.push({seed:f.seedPlay,concept:f.s[0],cover:f.s[5],outlet,release,before:goodA,after:goodB,anyBefore:anyA,anyAfter:anyB});
   const after=new Map(b.candidates.map(c=>[key(c),c]));
   for(const c of a.candidates){
    const d=after.get(key(c));if(!d)continue;counts.rollChoices++;
    const pickAdded=c.result!=='INTERCEPTION'&&d.result==='INTERCEPTION',pickLost=c.result==='INTERCEPTION'&&d.result!=='INTERCEPTION';
    counts.allPickGain+=pickAdded;counts.allPickLoss+=pickLost;
    if(c.receiver===outlet){
     counts.outletChoices++;counts.outletOutcomeGains+=c.result!=='COMPLETE'&&d.result==='COMPLETE';counts.outletOutcomeLosses+=c.result==='COMPLETE'&&d.result!=='COMPLETE';counts.outletPickGain+=pickAdded;counts.outletPickLoss+=pickLost;
    }else{
     counts.otherChoices++;counts.changedOtherCompletions+=Number(d.result==='COMPLETE')-Number(c.result==='COMPLETE');
    }
   }
  }
 }
 return counts;
}
const runs=(process.argv.includes('--daily-only')?[]:[839617,177059,991017]).map(seed=>audit(Array.from({length:36},(_,i)=>{
 const f=fixture(i,seed);f.blockRatings=Array(5).fill([-.4,0,.25][Math.floor(i/4)%3]);if(i%3===0)f.mir=-1;if(i%9===0)f.s[3]=92;if(i%7===0)f.protection.extra=1;return f;
}),seed));
const data=process.argv.find(x=>x.endsWith('.json'));
if(data)runs.push(audit(JSON.parse(fs.readFileSync(data,'utf8')).filter(f=>!f.calledRun&&f.passStyle==='standard'&&!f.scenarioInfo?.tracking),'Daily Five browser-origin setups'));
console.log(JSON.stringify({scope:'First two early player-outlet reads, target held .36s instead of .70–.88s; not a change to completion odds or assigned roles. Research only.',runs},null,2));
