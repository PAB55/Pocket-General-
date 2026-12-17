'use strict';
// Usage: node scripts/trajectory_landmarks_audit.cjs <baseline simulation-worker.js>
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const load=f=>{const source=fs.readFileSync(f,'utf8'),layout=source.match(/^function coverageLayout\([^]*?^\}/m)[0];return new Function(source+'\n'+layout+'\nreturn {calculateSimulation,coverageLayout,packSimulation};')();};
const baseline=load(process.argv[2]),candidate=load(path.join(__dirname,'../engine/simulation-worker.js'));
const schemes=['Cover 0 blitz','Cover 1','Cover 1 Robber','Cover 2','Cover 2 Man','Tampa 2','Cover 3','Cover 3 Sim Pressure','Cover 4','Cover 6','Cover 9'];
const tests=[];
for(const scheme of schemes)for(const style of ['standard','chip','rpo'])for(let i=0;i<3;i++){
 const rush=scheme==='Cover 0 blitz'?6:4,variant=(tests.length+i)%6,practiceCoverTwo=i===0&&scheme==='Cover 2',practiceCoverThree=i===0&&scheme==='Cover 3';
 const input={
  s:['AUDIT','2nd',8,32,3.4,scheme,[[[-23,0],[-23,9],[-11,11]],[[-10,-1.5],[-10,14]],[[8,-1.5],[8,11],[2,11]],[[22,0],[22,18],[15,22]],[[4,-5],[4,0],[10,2]]],baseline.coverageLayout(scheme,rush)],
  scenarioInfo:{variant,rush,practiceCoverTwo,practiceCoverThree,id:practiceCoverThree?'practice-cover1-zone':'audit'},
  practiceCoverTwo,practiceCoverThree,seedPlay:1729+tests.length*97,hot:i===1?{1:'OPTION'}:{},eyes:i===2?[{at:.8,side:1},{at:1.2,side:-1}]:[],
  extended:i===2,ex:1.1,side:i===2?-1:0,mir:i===1?-1:1,preState:null,motionLog:[],
  difficulty:[1.13,1.0,.85][i],selectedQB:'Generic',PROFILES:{Generic:[2.8,15,8,0,90,1,7.2]},
  RECEIVERS:Array.from({length:5},()=>['WR',3,65,8,0,9.2]),protection:{slide:0,extra:i},passStyle:style,
  calledRun:style==='rpo'?{name:'ZONE READ',dir:1,option:true}:null,aud:0,protectionChanged:!!i,
  blockRatings:[],opponentPressure:1,campaign:false
 };
 const initial=baseline.calculateSimulation(input).sim[0];
 input.preState=initial;
 initial.cv[0].x+=.8;initial.ru[0].z+=.18;
 if(i>0)input.motionLog=[{at:0,i:2}];
 tests.push(input);
}
const elapsed=(api,input)=>{const a=performance.now(),result=api.packSimulation(api.calculateSimulation(input));return [result,performance.now()-a];};
const parity=[];for(const input of tests){const [before]=elapsed(baseline,input),[after]=elapsed(candidate,input);assert.deepEqual(after,before,input.s[5]+' '+input.passStyle+' seed '+input.seedPlay);parity.push(after);}
const times=[[],[]];for(let k=0;k<3;k++)for(let i=0;i<tests.length;i++){
 for(const n of (k+i)%2?[1,0]:[0,1])times[n].push(elapsed(n?candidate:baseline,tests[i])[1]);
}
const stats=x=>{x.sort((a,b)=>a-b);const q=p=>+x[Math.ceil(x.length*p)-1].toFixed(2);return {n:x.length,p50:q(.50),p95:q(.95)};};
console.log({fixtures:tests.length,framesMatched:parity.reduce((sum,x)=>sum+x.length,0),baseline:stats(times[0]),candidate:stats(times[1])});
