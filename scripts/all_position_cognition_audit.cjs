'use strict';
// Independent modeled cognition: no claim of empirical or monotonic skill calibration.
function audit(source,workerSource,lab,worker){
 const groups={receiver:'rx',coverage:'cv',block:'ol',rush:'ru'},changed=Object.fromEntries(Object.keys(groups).map(k=>[k,0]));let neutral=0,repeat=0;
 const clone=x=>JSON.parse(JSON.stringify(x)),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 for(let i=0;i<12;i++){
  const v=lab.input(lab.scenario('position-cognition:638:'+i,true),['Cover 1','Cover 2','Cover 3','Cover 4'][i%4]);
  v.scenarioInfo.hybridReceiverReads=true;v.scenarioInfo.hybridTrenches=true;v.campaign=true;v.extended=true;v.ex=1.1;v.side=i%2?1:-1;v.hot={1:'OPTION'};
  const run=(kind,rating)=>{const x=clone(v);
   if(kind==='receiver')for(let j=0;j<4;j++)x.RECEIVERS[j][8]=rating;
   if(kind==='coverage')x.scenarioInfo.defensiveTraits.cv.forEach(t=>t.coverageRecognition=rating);
   if(kind==='block')x.scenarioInfo.blockRecognition=Array(5).fill(rating);
   if(kind==='rush')x.scenarioInfo.defensiveTraits.ru.forEach(t=>t.rushRecognition=rating);
   return worker.calculateSimulation(x);
  };
  const base=run('none',75);
  for(const [kind,key] of Object.entries(groups)){
   const a=run(kind,55),b=run(kind,95),n=run(kind,75);
   if(!same(base,n))throw Error('Neutral cognition drift '+kind);neutral++;
   if(!same(b,run(kind,95)))throw Error('Non-deterministic '+kind);repeat++;
   if(!b.sim.every(f=>Object.values(f).flat().every(p=>Number.isFinite(p.x)&&Number.isFinite(p.z))))throw Error('Nonfinite trajectory '+kind);
   changed[kind]+=Number(a.sim.some((f,j)=>f[key].some((p,k)=>p.x!==b.sim[j][key][k].x||p.z!==b.sim[j][key][k].z)));
  }
 }
 for(const [k,n] of Object.entries(changed))if(!n)throw Error('No sensitivity '+k);
 const get=(s,n)=>{const a=s.split('\n'),i=a.findIndex(x=>x.startsWith('function '+n+'(')),j=a.findIndex((x,k)=>k>i&&x==='}');return a.slice(i,j+1).join('\n')};
 const load=s=>new Function(get(s,'chooseAgentAction')+'\n'+get(s,'opponentQBDecision')+'\nreturn opponentQBDecision')();
 const browser=load(source),cpu=load(workerSource);let qbChanged=0,qbNeutral=0,qbParity=0;
 const random=seed=>()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
 for(let i=0;i<256;i++){
  const seed=(Math.imul(i+1,2654435761))>>>0,context=['qb-normal','qb-long','qb-short','qb-late','qb-redzone'][i%5],p={decisionAgent:{contexts:{[context]:{quick:{n:30,mean:.7},intermediate:{n:20,mean:.4},deep:{n:10,mean:.6}}}}};
  const decide=(fn,rating)=>fn(rating===null?p:{...p,processing:rating},context,random(seed));
  if(decide(browser,null)!==decide(browser,75))throw Error('QB neutral drift');qbNeutral++;
  for(const rating of [55,75,95]){if(decide(browser,rating)!==decide(cpu,rating))throw Error('QB policy parity');qbParity++;}
  qbChanged+=Number(decide(cpu,55)!==decide(cpu,95));
 }
 if(!qbChanged)throw Error('No QB sensitivity');
 return {scenarios:12,changed,neutral,repeat,qbChanged,qbNeutral,qbParity,scope:'Synthetic deterministic sensitivity, not evidence of NFL-calibrated player skill.'};
}
module.exports={audit};
if(require.main===module){
 const fs=require('node:fs'),path=require('node:path'),root=path.join(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8'),source=read('index.html'),worker=require('../engine/simulation-worker.js'),{createLab}=require('./physics_self_play.cjs'),{createDiverseLab}=require('./diverse_physics_lab.cjs');
 console.log(JSON.stringify(audit(source,read('engine/simulation-worker.js'),createDiverseLab(source,worker,createLab),worker),null,2));
}
