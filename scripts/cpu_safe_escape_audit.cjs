'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const worker=require('../engine/simulation-worker.js');
const prior=process.argv[2]?require(path.resolve(process.argv[2])):null;
const scenarios=[
 {name:'strong-line',line:.45,recognition:87,mobility:1.38,processing:91},
 {name:'average-line',line:0,recognition:75,mobility:1.12,processing:77},
 {name:'weak-line',line:-.55,recognition:65,mobility:1.25,processing:72}
];
const modes={off:null,v1:'observed-escape-v1',v2:'observed-escape-v2',v3:'observed-escape-v3'};
function metric(r){return {drives:1,plays:r.playLog.length,passes:r.playLog.filter(x=>x.qb).length,points:r.points,yards:r.playLog.reduce((n,x)=>n+x.gain,0),completions:r.playLog.filter(x=>x.result==='COMPLETE').length,sacks:r.playLog.filter(x=>x.result==='SACK').length,picks:r.playLog.filter(x=>x.result==='INTERCEPTION').length,escapes:r.playLog.filter(x=>x.pocket?.escapeAt!=null).length,escapeSacks:r.playLog.filter(x=>x.pocket?.escapeAt!=null&&x.result==='SACK').length}}
function football(r){return JSON.stringify(r.playLog.map(({pocket,...p})=>p))}
let samples=[],deltas=[],priorComparisons=0,laneVetoes=0;
for(const [si,s] of scenarios.entries()){
 let stats={},different={v1:0,v2:0,v3:0};
 for(let i=0;i<48;i++){
  const input={available:120,team:'KC',qb:{id:'qb',processing:s.processing,recognition:s.recognition},qbProfile:[2.8,15,8,0,90,s.mobility,7.9],receivers:Array.from({length:5},()=>['CPU',3,65,8,0,9.2,{},75,75]),blockRatings:Array(5).fill(s.line),blockRecognition:Array(5).fill(s.recognition),hybridRunReads:true,hybridTrenches:true,hybridReceiverReads:true,spot:[18,25,45,72][i%4],quarter:i%3===0?4:1,seconds:i%3===0?132:900,lead:[0,-4,3][i%3],runRate:.40,neutralPace:33,defensiveTraits:{},qbModel:'observed-pressure-v1',qbDiagnostics:true,timingExperiment:true,seed:817001+400*si+i};
  let results={};
  for(const [key,pocketModel] of Object.entries(modes)){
   const args={...input,pocketModel};
   let r=worker.simulateOpponentDrive(key==='v3'?{...args,pocketDiagnostics:true}:args),m=metric(r);
   if(prior&&key!=='v3'){assert.deepEqual(r,prior.simulateOpponentDrive(args));priorComparisons++;}
   if(key!=='off')different[key]+=Number(football(r)!==football(results.off));
   if(key==='v3')laneVetoes+=r.playLog.reduce((n,p)=>n+(p.pocket?.trace?.blockedLane||0),0);
   stats[key]??={};for(const [k,v] of Object.entries(m))stats[key][k]=(stats[key][k]||0)+v;
   results[key]=r;
  }
  const a=metric(results.off), b=metric(results.v3);
  deltas.push({scenario:s.name,seed:input.seed,sacks:b.sacks-a.sacks,points:b.points-a.points,yards:b.yards-a.yards});
 }
 samples.push({scenario:s.name,stats,different});

}
console.log(JSON.stringify({scope:'Paired synthetic drives at each line strength, same seeds and game situations per arm. New seeds for this experiment. Not NFL calibration or a deployment gate.',seedsPerScenario:48,scenarios:samples,priorComparisons,laneVetoes,deltas,deploy:false},null,2));
