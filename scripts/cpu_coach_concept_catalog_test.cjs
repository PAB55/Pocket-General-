'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8'),worker=fs.readFileSync(path.join(root,'engine/simulation-worker.js'),'utf8');
const lines=html.split('\n'),ix=lines.findIndex(l=>l.startsWith('const routeSets=')),end=lines.findIndex((l,j)=>j>ix&&l.startsWith('Object.assign(routeSets,'));
const code=lines.find(l=>l.startsWith('const extraConcepts='))+'\n'+lines.slice(ix,end+1).join('\n')+'\n'+lines.find(l=>l.startsWith('function conceptFamily('))+'\nreturn Object.fromEntries(Object.entries(routeSets).map(([name,routes])=>[name,{routes,family:conceptFamily(name)}]));';
const concepts=new Function(code)(),menus={quick:[],balanced:[],vertical:[]};
for(const [name,e] of Object.entries(concepts))menus[e.family==='quick'?'quick':e.family==='deep'?'vertical':'balanced'].push({name,routes:e.routes});
const declaration=worker.split('\n').find(l=>l.startsWith(' const cpuCoachPassMenus='));
assert(declaration,'worker concept catalog missing');const actual=JSON.parse(declaration.trim().slice('const cpuCoachPassMenus='.length,-1));
assert.deepEqual(actual,menus);
assert.equal(Object.keys(concepts).length,32);
assert.deepEqual(Object.values(actual).map(x=>x.length),[12,10,10]);
const sim=require(path.join(root,'engine/simulation-worker.js'));
const selected=new Set(),families={quick:0,balanced:0,vertical:0};let run=0;
for(let i=0;i<48;i++){
 const input={seed:Math.imul(134565+i,2654435761)>>>0,team:'BUF',qb:{id:'Q'+i,processing:75},qbProfile:[2.8,15,8,0,90,1,7.2],receivers:Array.from({length:5},(_,j)=>['CPU',3,65,8,0,j===4?9.2:j===2?8.7:9.5]),blockRatings:Array(5).fill(0),spot:[15,45,80][i%3],available:1,quarter:i%3===0?4:1,seconds:i%3===0?180:900,lead:i%3===0?-7:0,runRate:.43,neutralPace:30};
 const result=sim.simulateOpponentDrive(input);
 assert(result.duration<=1);assert(result.playLog.length===result.snaps);
 for(const p of result.playLog){if(p.result==='HANDOFF'||p.result==='QB RUN'){run++;assert(!p.concept);continue;}assert(p.concept&&menus[p.call]?.some(x=>x.name===p.concept),JSON.stringify(p));selected.add(p.concept);families[p.call]++;}
}
assert(selected.size>=12,JSON.stringify([...selected]));assert(Object.values(families).every(n=>n>0));assert(run>0);
console.log(JSON.stringify({catalog:32,selected:selected.size,run,families}));
