'use strict';
function audit(lab,w,old,h){
 const state={down:3,need:10,spot:50},rows=Array.from({length:40},(_,i)=>({team:'BUF',bucket:'late:long:field',kind:'pass',depth:26,location:'middle',snapId:String(i)})),memory=h.tendencySnapshot({rows},state,'BUF'),neutral=h.tendencySnapshot({rows:rows.slice(0,1)},state,'BUF');
 let parity=0,neutralParity=0,manChanged=0,receiverChanged=0,receiverChecks=0;
 for(let i=0;i<12;i++)for(const scheme of ['Cover 1','Cover 2 Man','Cover 3','Cover 4']){
  const q=lab.scenario('two-way:99716:'+i,true),v=lab.input(q,scheme),a=w.calculateSimulation(v);if(old&&JSON.stringify(a)!==JSON.stringify(old.calculateSimulation(v)))throw Error('Default parity');parity++;
  const b=w.calculateSimulation({...v,scenarioInfo:{...v.scenarioInfo,hybridDefense:neutral}});if(JSON.stringify(a)!==JSON.stringify(b))throw Error('Neutral memory');neutralParity++;
  const c=w.calculateSimulation({...v,scenarioInfo:{...v.scenarioInfo,hybridDefense:memory}});if(c.contactTime!==a.contactTime)throw Error('Pocket altered');let changed=false;
  for(let k=0;k<a.sim.length;k+=15){for(const key of ['rx','ru','ol'])if(JSON.stringify(a.sim[k][key])!==JSON.stringify(c.sim[k][key]))throw Error('Unrelated motion');for(let j=0;j<Math.min(5,c.sim[k].cv.length);j++)if(JSON.stringify(c.sim[k].cv[j])!==JSON.stringify(a.sim[k].cv[j]))changed=true;}
  if(scheme==='Cover 1'||scheme==='Cover 2 Man')manChanged+=Number(changed);
  const option={...v,hot:{...v.hot,0:'OPTION'},RECEIVERS:v.RECEIVERS.map((p,j)=>j===0?[p[0],4.5,...p.slice(2,6),{'option-tight':{inside:.45,outside:-.45,hold:0},'option-space':{inside:.45,outside:-.45,hold:0}}]:p)},x=w.calculateSimulation(option),y=w.calculateSimulation({...option,scenarioInfo:{...option.scenarioInfo,hybridReceiverReads:true}});
  if(x.contactTime!==y.contactTime)throw Error('Receiver option affected pocket');let rc=false;
  for(let k=0;k<x.sim.length;k+=15){for(const key of ['ru','ol'])if(JSON.stringify(x.sim[k][key])!==JSON.stringify(y.sim[k][key]))throw Error('Blocking changed');for(let j=0;j<5;j++){const p=y.sim[k].rx[j];if(!Number.isFinite(p.x)||!Number.isFinite(p.z)||Math.abs(p.x)>26)throw Error('Receiver bounds');if(j===0&&JSON.stringify(p)!==JSON.stringify(x.sim[k].rx[j]))rc=true;else if(j!==0&&JSON.stringify(p)!==JSON.stringify(x.sim[k].rx[j]))throw Error('Unrelated route');}}
  receiverChanged+=Number(rc);receiverChecks++;
 }
 return {seed:99716,parity,neutralParity,manChanged,manCases:24,receiverChanged,receiverChecks,scope:'Trajectory invariants; not live browser or NFL outcome calibration'};
}
module.exports={audit};
if(require.main===module){const fs=require('node:fs'),path=require('node:path'),root=path.join(__dirname,'..'),source=fs.readFileSync(path.join(root,'index.html'),'utf8'),worker=require('../engine/simulation-worker.js'),lab=require('./diverse_physics_lab.cjs').createDiverseLab(source,worker,require('./physics_self_play.cjs').createLab);console.log(JSON.stringify(audit(lab,worker,null,require('../engine/hybrid-defense.js')),null,2));}
