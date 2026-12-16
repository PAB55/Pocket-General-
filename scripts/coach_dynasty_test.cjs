'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
for(const m of source.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)){if(m[1].trim())new Function(m[1]);}
const fn=source.match(/^function coachObservedChoice\([^]*?^\}/m);
assert(fn);
const choose=new Function('const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),lane=()=>5;'+fn[0]+';return coachObservedChoice')();
const frame={rx:[{x:1,z:6},{x:9,z:12},{x:14,z:24}],cv:[{x:1,z:7},{x:20,z:24}],ru:[]},qb={x:0,z:-6};
assert.equal(choose(frame,qb,[0,1,2],()=>true).i,2);
assert.equal(choose(frame,qb,[0,1,2],i=>i!==2).i,1);
assert.equal(choose(frame,qb,[0,2],i=>i===0).type,'bullet');
assert.equal(choose(frame,qb,[0,1,2],()=>false),null);
assert(source.includes("camp=makeCamp(old.kind,old.year+1,archive,old.team)"));
assert(source.includes("if(old.kind==='dynasty')camp.coachRole=old.coachRole"));
assert(source.includes("campaigns[camp.kind]=camp"));
assert(source.includes("return mode==='coach'||mode==='dynasty'"));
console.log({coachObservation:true,skipsIneligible:true,dynastyCarriesRole:true});
