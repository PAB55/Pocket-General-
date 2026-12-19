const assert=require('node:assert/strict'),{performance}=require('node:perf_hooks');
const path=require('node:path');
if(!process.argv[2])throw Error('Usage: node scripts/seeded_motion_bench.cjs BASELINE_WORKER');
const b=require(path.resolve(process.argv[2])),c=require('../engine/simulation-worker.js');
const base={s:['ROLL','2nd',8,40,3.4,'Cover 3',[[[-23,0],[-23,20]],[[-10,-1.5],[-10,8],[1,8]],[[8,-1.5],[8,10]],[[23,0],[23,12]],[[4,-5],[4,0],[10,2]]],[[-18,5],[-8,5],[0,5],[8,5],[-18,15],[0,15],[18,15]]],scenarioInfo:{variant:0,rush:4},seedPlay:443011,hot:{},eyes:[],extended:false,ex:0,side:0,mir:1,preState:null,motionLog:[],difficulty:1.13,selectedQB:'QB',PROFILES:{QB:[2.8,15,8,0,90,1,7.2]},RECEIVERS:Array.from({length:5},()=>['WR',3,65,8,0,9.2]),protection:{slide:0,extra:0},passStyle:'standard',calledRun:null,aud:0,protectionChanged:false,blockRatings:[0,0,0,0,0],opponentPressure:1,campaign:false};

const fixtures=[];
for(const split of [339921,701531])for(let i=0;i<32;i++){
 const v=structuredClone(base);v.seedPlay=split+i;v.s[5]=['Cover 1','Cover 2','Cover 3','Cover 0 blitz','Cover 4','Cover 6','Cover 2 Man','Cover 9'][i%8];
 if(i%8===3){v.scenarioInfo.rush=6;v.s[7]=v.s[7].slice(0,5);}
 v.scenarioInfo.variant=i%6;v.difficulty=[.92,1,1.13][i%3];v.s[3]=[6,40,82][i%3];
 v.protection={slide:i%3-1,extra:0};v.blockRatings.fill(i%2?.24:-.25);
 v.scenarioInfo.defensiveTraits={ru:Array.from({length:v.scenarioInfo.rush},(_,j)=>({rating:55+(i+j*11)%45})),cv:Array.from({length:v.s[7].length},(_,j)=>({coverageRecognition:55+(i+j*7)%45}))};
 v.RECEIVERS.forEach((r,j)=>{r[1]=1+((i+j)%8)*.55;r[5]=8.2+(i%6+j)*.15;});
 if(i%4){v.extended=true;v.ex=.58+(i%5)*.22;v.side=i%2?-1:1;v.scenarioInfo.playerRollout=true;}
 fixtures.push(v);
}
let equal=0,checks=0;
const sides=[b,c];for(let i=0;i<24;i++)for(const x of sides)x.calculateSimulation(fixtures[i]);
for(const v of fixtures){const old=b.calculateSimulation(v),next=c.calculateSimulation(v);assert.deepEqual(next,old);equal++;checks+=old.sim.length;}
const ms=[];
for(let pass=0;pass<4;pass++)for(let i=0;i<fixtures.length;i++){
 const t=[];
 for(const arm of (i+pass)%2?[1,0]:[0,1]){const started=performance.now();sides[arm].calculateSimulation(fixtures[i]);t[arm]=performance.now()-started;}
 ms.push(t);
}
const q=(a,p=.5)=>a.slice().sort((x,y)=>x-y)[Math.floor((a.length-1)*p)];
console.log(JSON.stringify({equal,checks,pairs:ms.length,baselineP50:q(ms.map(x=>x[0])),candidateP50:q(ms.map(x=>x[1])),
 baselineP95:q(ms.map(x=>x[0]),.95),candidateP95:q(ms.map(x=>x[1]),.95),
 pairedMedianSavedMs:q(ms.map(x=>x[0]-x[1])),candidateWins:ms.filter(x=>x[1]<x[0]).length}));
