'use strict';
function audit(lab,w,h){
 const state={down:3,need:10,spot:50},rows=Array.from({length:40},(_,i)=>({team:'BUF',bucket:'late:long:field',kind:'pass',depth:26,location:'middle',snapId:String(i)})),snap=h.tendencySnapshot({rows},state,'BUF'),neutral=h.tendencySnapshot({rows:rows.slice(0,1)},state,'BUF');let neutralParity=0,checks=0,changed=0;
 if(snap.deep<=0||snap.middle<=0||snap.short>=0||h.tendencySnapshot({rows},state,'NYJ').n!==0||h.tendencySnapshot({rows:[rows[0],rows[0]]},state,'BUF').n!==1)throw Error('Snapshot invariant');
 for(let i=0;i<8;i++)for(const scheme of ['Cover 1','Cover 2','Cover 3','Cover 4','Cover 0 blitz','Cover 2 Man']){
 const q=lab.scenario('hybrid-zone:99715:'+i,true),v=lab.input(q,scheme),a=w.calculateSimulation(v),run=memory=>w.calculateSimulation({...v,scenarioInfo:{...v.scenarioInfo,hybridDefense:memory}}),b=run(neutral),c=run(snap);if(JSON.stringify(a)!==JSON.stringify(b))throw Error('Neutral memory changed physics');neutralParity++;
 if(c.contactTime!==a.contactTime||c.sim.length!==a.sim.length)throw Error('Pocket changed');let different=false;
 for(let k=0;k<c.sim.length;k+=30){for(const key of ['rx','ru','ol'])if(JSON.stringify(c.sim[k][key])!==JSON.stringify(a.sim[k][key]))throw Error('Unrelated trajectory');for(let j=0;j<c.sim[k].cv.length;j++){const p=c.sim[k].cv[j],x=a.sim[k].cv[j];if(!Number.isFinite(p.x)||!Number.isFinite(p.z)||Math.abs(p.x)>27)throw Error('Position bound');if(p.x!==x.x||p.z!==x.z)different=true;}}
 changed+=Number(different);checks++;}
 return {seed:99715,neutralParity,checks,changed,scope:'Trajectory invariants only; not outcome calibration'};
}
module.exports={audit};
if(require.main===module){const fs=require('node:fs'),path=require('node:path'),root=path.join(__dirname,'..'),source=fs.readFileSync(path.join(root,'index.html'),'utf8'),worker=require('../engine/simulation-worker.js'),lab=require('./diverse_physics_lab.cjs').createDiverseLab(source,worker,require('./physics_self_play.cjs').createLab);console.log(JSON.stringify(audit(lab,worker,require('../engine/hybrid-defense.js')),null,2));}
