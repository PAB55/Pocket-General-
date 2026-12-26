'use strict';
const fs=require('fs'),path=require('path')
const base=process.argv[2],cand=process.argv[3],inputFile=process.argv[4],seed=process.argv[5]||'A';
const data=JSON.parse(fs.readFileSync(inputFile)),A=require(process.env.BASE_WORKER),B=require(cand+'/engine/simulation-worker');
const source=fs.readFileSync(base+'/index.html','utf8'),a=source.split('\n'),get=name=>{const i=a.findIndex(l=>l.startsWith('function '+name+'('));if(i<0)throw Error(name);return a[i].endsWith('}')?a[i]:a.slice(i,a.findIndex((l,j)=>j>i&&l==='}')+1).join('\n')};
const start=a.findIndex(l=>l.startsWith('const runConcepts=')),end=a.findIndex((l,i)=>i>start&&l==='};');
const api=new Function('const cl=(x,a,b)=>Math.max(a,Math.min(b,x));'+a.slice(start,end+1).join('\n')+'\n'+['routeFor','coverageLayout','hash32','rng'].map(get).join('\n')+';return {runConcepts,routeFor,coverageLayout,hash32,rng}')();
const names=Object.keys(api.runConcepts).filter(k=>!api.runConcepts[k].qb&&!api.runConcepts[k].option&&!api.runConcepts[k].delay),schemes=['Cover 1','Cover 2','Cover 3','Cover 4','Cover 0 blitz','Cover 2 Man','Cover 6','Cover 9','Tampa 2','Cover 1 Robber','Cover 3 Sim Pressure'];
const results=[];
for(const row of data.rows){
 const r=api.rng(api.hash32('run-contact-context:'+seed+':'+row.game+':'+row.play)),name=names[Math.floor(r()*names.length)],scheme=schemes[Math.floor(r()*schemes.length)],nr=scheme==='Cover 0 blitz'?6:4,dir=r()<.5?-1:1,calledRun={name,...api.runConcepts[name],dir},room=100-row.spot,need=Math.min(room,row.need),rbSide=r()<.5?-1:1;
 const routes=['slant','quickout','hitch','slant','check'].map((x,j)=>api.routeFor(x,[-23,-10,8,23,rbSide*4][j],j===4?-5:j===1||j===2?-1.5:0,j===4?rbSide:j<2?1:-1,need,room,j));
 const input={s:['LAB',['1st','2nd','3rd','4th'][row.down-1],need,row.spot,3.4,scheme,routes,api.coverageLayout(scheme,nr)],scenarioInfo:{variant:Math.floor(r()*6),rush:nr},seedPlay:api.hash32('run-contact-run:'+seed+':'+row.game+':'+row.play),hot:{},eyes:[],extended:false,ex:0,side:0,mir:1,preState:null,motionLog:[],difficulty:1.13,selectedQB:'Generic',PROFILES:{Generic:[2.8,15,8,0,90,1,7.2]},RECEIVERS:Array.from({length:5},(_,j)=>['LAB',3,65,8,0,j===4?8.6+r()*1.2:j===2?8.7:9.5]),protection:{slide:0,extra:0},passStyle:'rpo',calledRun,aud:0,protectionChanged:false,blockRatings:Array.from({length:5},()=>r()*.30),opponentPressure:1,campaign:false};
 const a=A.calculateSimulation(input,{kind:'agent-run'}),b=B.calculateSimulation({...input,scenarioInfo:{...input.scenarioInfo,jointRunSweepShadow:true}},{kind:'agent-run'});
 if(!Number.isFinite(a.gain)||!Number.isFinite(b.gain)||!Number.isFinite(a.epa)||!Number.isFinite(b.epa))throw Error('Invalid run');
 results.push({rbSide,dir,week:row.week,down:row.down,spot:row.spot,need,scheme,name,observed:row.yards,a:{gain:a.gain,result:a.result,reason:a.reason,epa:a.epa,failedMesh:!!a.failedMesh},b:{gain:b.gain,result:b.result,reason:b.reason,epa:b.epa,failedMesh:!!b.failedMesh}})
}
const measure=(rows,key)=>{const vals=rows.map(x=>key==='observed'?x.observed:x[key].gain);return {n:rows.length,ypc:vals.reduce((s,v)=>s+v,0)/vals.length,negative:vals.filter(v=>v<0).length/vals.length,explosive15:vals.filter(v=>v>=15).length/vals.length,explosive20:vals.filter(v=>v>=20).length/vals.length,failedMesh:key==='observed'?null:rows.filter(x=>x[key].failedMesh).length,epa:key==='observed'?null:rows.reduce((s,v)=>s+v[key].epa,0)/rows.length}}
const group=rows=>Object.fromEntries(['observed','a','b'].map(k=>[k,measure(rows,k)]));
console.log(JSON.stringify({seed,scope:'Actual heldout down/distance/spot only; synthetic concept, coverage, roster; descriptive not matched observed outcomes',all:group(results),weeks:Object.fromEntries([11,12,13].map(w=>[w,group(results.filter(x=>x.week===w))])),concepts:Object.fromEntries(names.map(n=>[n,group(results.filter(x=>x.name===n))])),rows:results},null,2))
