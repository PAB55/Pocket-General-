'use strict';
const fs=require('node:fs'),path=require('node:path');
function runRushBenchmark(source,worker,n=36,seed='development'){
 if(typeof seed!=='string'||!seed)throw Error('Benchmark seed required');
 if(!Number.isInteger(n)||n<6||n>6000||n%6)throw Error('Budget must be a multiple of six');
 const a=source.split('\n'),get=name=>{const i=a.findIndex(l=>l.startsWith('function '+name+'('));if(i<0)throw Error(name);return a[i].endsWith('}')?a[i]:a.slice(i,a.findIndex((l,j)=>j>i&&l==='}')+1).join('\n')};
 const start=a.findIndex(l=>l.startsWith('const runConcepts=')),end=a.findIndex((l,i)=>i>start&&l==='};'),api=new Function('const cl=(x,a,b)=>Math.max(a,Math.min(b,x));'+a.slice(start,end+1).join('\n')+'\n'+['routeFor','coverageLayout','hash32','rng'].map(get).join('\n')+';return {runConcepts,routeFor,coverageLayout,hash32,rng}')();
 const names=['INSIDE ZONE','OUTSIDE ZONE','POWER','COUNTER','DUO','TOSS'],schemes=['Cover 1','Cover 2','Cover 3','Cover 4','Cover 0 blitz','Cover 2 Man'],rows=[];
 for(let i=0;i<n;i++){const pair=Math.floor(i/names.length),r=api.rng(api.hash32('rush-lab:'+seed+':'+pair)),spot=20+Math.floor(r()*70),need=Math.min(100-spot,2+Math.floor(r()*10)),name=names[i%names.length],scheme=schemes[Math.floor(r()*schemes.length)],nr=scheme==='Cover 0 blitz'?6:4,dir=pair%2?1:-1,calledRun={name,...api.runConcepts[name],dir},room=100-spot;
  const routes=['slant','quickout','hitch','slant','check'].map((x,j)=>api.routeFor(x,[-23,-10,8,23,4][j],j===4?-5:j===1||j===2?-1.5:0,j===4?1:j<2?1:-1,need,room,j));
  const input={s:['LAB','1st',need,spot,3.4,scheme,routes,api.coverageLayout(scheme,nr)],scenarioInfo:{variant:pair%6,rush:nr},seedPlay:api.hash32('run:'+seed+':'+pair),hot:{},eyes:[],extended:false,ex:0,side:0,mir:1,preState:null,motionLog:[],difficulty:1.13,selectedQB:'Generic',PROFILES:{Generic:[2.8,15,8,0,90,1,7.2]},RECEIVERS:Array.from({length:5},(_,j)=>['LAB',3,65,8,0,j===4?9.2:j===2?8.7:9.5]),protection:{slide:0,extra:0},passStyle:'rpo',calledRun,aud:0,protectionChanged:false,blockRatings:[0,0,0,0,0],opponentPressure:1,campaign:false};
  const e=worker.calculateSimulation(input,{kind:'agent-run'});if(!Number.isFinite(e.epa)||!Number.isFinite(e.gain))throw Error('Invalid rush');rows.push(e);
 }
 const carries=rows.filter(x=>x.result==='HANDOFF'),mean=(a,k)=>a.reduce((s,e)=>s+e[k],0)/Math.max(1,a.length);
 return {scope:'paired synthetic physics run benchmark; actual RPO route setup; not NFL calibration',seed,pairedSituations:n/names.length,snaps:n,carries:carries.length,failedMesh:rows.filter(x=>x.failedMesh).length,yardsPerCarry:mean(carries,'gain'),epaPerSnap:mean(rows,'epa'),blockObservations:rows.reduce((s,e)=>s+e.blocks,0),concepts:Object.fromEntries(names.map(name=>{const a=rows.filter(x=>x.policy===name),c=a.filter(x=>x.result==='HANDOFF');return [name,{snaps:a.length,carries:c.length,ypc:mean(c,'gain'),epa:mean(a,'epa'),negativeRate:c.filter(x=>x.gain<0).length/Math.max(1,c.length),explosiveRate:c.filter(x=>x.gain>=15).length/Math.max(1,c.length)}]}))};
}
module.exports=runRushBenchmark;
if(require.main===module){const root=path.join(__dirname,'..');console.log(JSON.stringify(runRushBenchmark(fs.readFileSync(path.join(root,'index.html'),'utf8'),require('../engine/simulation-worker.js'),Number(process.argv[2]||36)),null,2));}
