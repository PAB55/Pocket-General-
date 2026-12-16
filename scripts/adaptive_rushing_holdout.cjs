'use strict';
function audit(lab,worker){
 const concepts=[{name:'INSIDE ZONE',gap:2.65,width:2.65,read:.75,stretch:0,scheme:'zone'},{name:'OUTSIDE ZONE',gap:6.8,width:2.65,read:.75,stretch:1,scheme:'zone'},{name:'POWER',gap:3.8,width:1.9,read:.85,stretch:0,scheme:'pull'},{name:'COUNTER',gap:3.8,width:1.9,read:.85,stretch:0,scheme:'pull'},{name:'DUO',gap:1.7,width:2,read:.75,stretch:0,scheme:'double'},{name:'TOSS',gap:9,width:4,read:.85,stretch:1,edge:11,scheme:'reach'}];
 const schemes=['Cover 1','Cover 2','Cover 3','Cover 4','Cover 0 blitz','Cover 2 Man'],stats={baseline:{n:0,yards:0,explosive:0,loss:0,td:0,failedMesh:0},adaptive:{n:0,yards:0,explosive:0,loss:0,td:0,failedMesh:0}};let changed=0,traceChanged=0,disabledParity=0,determinism=0;
 const add=(a,e)=>{a.n++;a.yards+=e.gain;a.explosive+=Number(e.gain>=10);a.loss+=Number(e.gain<0);a.td+=Number(e.td);a.failedMesh+=Number(e.failedMesh)};
 for(let i=0;i<48;i++){
  const q=lab.scenario('adaptive-rush:holdout:24601:'+i,true),v=lab.input(q,schemes[i%6]);v.mir=1;v.passStyle='rpo';v.calledRun={...concepts[Math.floor(i/6)%6],dir:i%2?1:-1};v.s[6][4][0]=[4,-5];v.RECEIVERS[4][7]=[65,75,90][i%3];v.scenarioInfo.defensiveTraits.cv.forEach((x,j)=>{x.position=j<2?'LB':j===2?'CB':'S'});
  const job={kind:'agent-run',learningTrace:true},run=flag=>worker.calculateSimulation({...v,scenarioInfo:{...v.scenarioInfo,hybridRunReads:flag}},job),a=worker.calculateSimulation(v,job),b=run(true);
  if(JSON.stringify(a)!==JSON.stringify(run(false)))throw Error('Disabled parity '+i);disabledParity++;
  if(JSON.stringify(b)!==JSON.stringify(run(true)))throw Error('Determinism '+i);determinism++;
  for(const e of [a,b]){if(!Number.isFinite(e.gain)||!Number.isFinite(e.end)||e.gain>100-v.s[3]||e.gain<-v.s[3])throw Error('Invalid run '+i);for(const f of e.learningTrace?.runFrames||[])for(const p of [f.runner,...f.cv,...f.ru,...f.ol,...f.rx])if(!p||!Number.isFinite(p.x)||!Number.isFinite(p.z)||Math.abs(p.x)>27.1)throw Error('Invalid frame '+i);}
  add(stats.baseline,a);add(stats.adaptive,b);changed+=Number(a.gain!==b.gain||a.result!==b.result);traceChanged+=Number(JSON.stringify(a.learningTrace)!==JSON.stringify(b.learningTrace));
 }
 if(!traceChanged)throw Error('No adaptive trajectories');
 return {disabledParity,determinism,changed,traceChanged,stats,scope:'Synthetic holdout; no claim of NFL calibration'};
}
module.exports={audit};
if(require.main===module){const fs=require('node:fs'),path=require('node:path'),worker=require('../engine/simulation-worker.js'),{createLab}=require('./physics_self_play.cjs'),{createDiverseLab}=require('./diverse_physics_lab.cjs');const lab=createDiverseLab(fs.readFileSync(path.join(__dirname,'../index.html'),'utf8'),worker,createLab);console.log(JSON.stringify(audit(lab,worker),null,2));}
