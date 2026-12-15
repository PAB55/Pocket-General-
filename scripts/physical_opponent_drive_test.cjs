'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
function verify(s,worker){
 const a=s.split('\n'),get=n=>{const i=a.findIndex(l=>l.startsWith('function '+n+'('));return a[i].endsWith('}')?a[i]:a.slice(i,a.findIndex((l,j)=>j>i&&l==='}')+1).join('\n')},valid=new Function(get('validOpponentPhysics')+';return validOpponentPhysics')();
 const base={seed:123,team:'BUF',qb:{id:'QB1'},qbProfile:[2.8,15,8,0,90,1,7.2],receivers:Array.from({length:5},(_,i)=>['CPU',3,65,8,0,i===4?9.2:i===2?8.7:9.5]),blockRatings:[0,0,0,0,0],spot:25,available:300,quarter:1,seconds:900,lead:0,runRate:.43,neutralPace:33};
 const rows=[];for(let i=0;i<16;i++){const input={...base,seed:123+i},frozen=JSON.stringify(input),p=worker.simulateOpponentDrive(input);assert(valid(p,input));assert.equal(JSON.stringify(p),JSON.stringify(worker.simulateOpponentDrive(input)));assert.equal(JSON.stringify(input),frozen);assert(p.playLog.every(x=>Number.isFinite(x.gain)&&x.down>=1&&x.down<=4));rows.push(p);}
 const tiny={...base,available:1};assert(valid(worker.simulateOpponentDrive(tiny),tiny));assert(!valid({...rows[0],duration:301},base));assert(!valid({...rows[0],source:'statistical'},base));assert(s.includes("delete e.opponentResolver;earnDefense"));assert(s.includes("phase='opponent';actions([])"));
 return {passed:true,drives:rows.length,snaps:rows.reduce((v,p)=>v+p.snaps,0),points:rows.reduce((v,p)=>v+p.points,0),outcomes:Object.fromEntries([...new Set(rows.flatMap(p=>p.playLog.map(x=>x.result)))].map(k=>[k,rows.flatMap(p=>p.playLog).filter(x=>x.result===k).length])),deterministic:true,clockBounds:true};
}
module.exports=verify;if(require.main===module){const root=path.join(__dirname,'..');console.log(verify(fs.readFileSync(path.join(root,'index.html'),'utf8'),require('../engine/simulation-worker.js')));}
