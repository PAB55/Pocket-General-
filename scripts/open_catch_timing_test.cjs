'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const files=['index.html','engine/simulation-worker.js'].map(p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8'));
const get=(s,n)=>{const lines=s.split('\n'),i=lines.findIndex(l=>l.startsWith('function '+n+'('));assert(i>=0);return lines.slice(i,(lines[i].endsWith('}')?i:lines.findIndex((x,j)=>j>i&&x==='}'))+1).join('\n');};
const getDelay=s=>{const m=get(s,'resolvePassFlight').match(/^ (function openCatchDelay\([\s\S]*?^ \})/m);assert(m);return m[1];};
const text=getDelay(files[0]);
assert.equal(text,getDelay(files[1]));
const f=new Function('const P=(x,z)=>({x,z}),goal=()=>60,s=[0,0,0,40],dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),ballAt=(e,u)=>P(e.from.x+(e.target.x-e.from.x)*u/e.travel,e.from.z+(e.target.z-e.from.z)*u/e.travel);'+text+';return openCatchDelay;')();
const e={from:{x:0,z:0},target:{x:10,z:0},travel:1,height:()=>1.8},r={x:10.2,z:0,vx:0,vz:0};
assert.equal(f(e,r,1.2,.9),.05,'Allow a briefly improving reach');
assert.equal(f(e,r,.85,.9),0,'Take an already reachable catch');
assert.equal(f(e,{...r,x:8},1,.9),0,'Do not wait when the ball is moving away');
assert.equal(f(e,r,1.2,1.01),0,'Do not wait after the intended arrival');
assert.equal(f({...e,height:()=>.35},r,1.2,.9),0,'Do not wait for the turf');
assert.equal(f({...e,height:()=>3.1},r,1.2,.9),0,'Do not wait for an uncatchable height');
assert.equal(f({...e,from:{x:0,z:0},target:{x:28,z:0}}, {...r,x:27.2},1.2,.92),0,'Do not wait across the boundary');
for(const src of files){
 assert(src.includes('!extended&&!scenarioInfo?.tracking&&!e.offTarget&&e.pressure>=3&&nearest>=3.6'));
 assert(src.includes('stableOpen&&openCatchDeadline===null'),'Wait is armed at most once');
 const resolved=get(src,'resolvePassFlight');
 assert(resolved.indexOf("passContact={kind:'tip'")<resolved.indexOf('const stableOpen='),'Defenders keep first contact opportunity');
}
console.log('Open catch window: matching browser/worker logic, one bounded delay, no out-of-bounds or away movement waits.');
