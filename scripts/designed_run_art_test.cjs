'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const source=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
function get(name){const start=source.indexOf('function '+name+'('),begin=source.indexOf('{',start);assert(start>=0);let depth=0;for(let i=begin;i<source.length;i++){if(source[i]==='{')depth++;if(source[i]==='}'&&--depth===0)return source.slice(start,i+1);}throw Error(name)}
const catalog=source.slice(source.indexOf('const runConcepts='),source.indexOf('function runMenu()'));
const api=new Function('const P=(x,z)=>({x,z}),mix=(a,b,t)=>a+(b-a)*t,DT=1/60;'+catalog+['runDesignPaths','designedRunReview','runReviewTrail'].map(get).join('\n')+';return {runConcepts,runDesignPaths,designedRunReview,runReviewTrail};')();
let cases=0;
for(const [name,c] of Object.entries(api.runConcepts))for(const room of [1,2,10,75])for(const x of [-6,-2,0,2,6]){
 const rb={x,z:-5},qb={x:0,z:c.sneak?-.9:-5};
 const a=api.runDesignPaths({name,...c,dir:1},rb,qb,room),b=api.runDesignPaths({name,...c,dir:-1},{x:-x,z:rb.z},qb,room);
 assert.equal(a.length,c.option?2:1);assert.equal(b.length,a.length);
 for(let i=0;i<a.length;i++){
  assert.deepEqual(a[i].points.map(p=>p.x===0?0:-p.x),b[i].points.map(p=>p.x===0?0:p.x));
  assert.deepEqual(a[i].points.map(p=>p.z),b[i].points.map(p=>p.z));
  assert(a[i].points.every(p=>Number.isFinite(p.x)&&Math.abs(p.x)<=12&&p.z<=room));
  assert.equal(a[i].points.at(-1).z,Math.min(room,2.2));
  assert.equal(a[i].points[0].x,i||c.qb?qb.x:rb.x);
  assert.equal(a[i].points.at(-1).x,i?-Math.max(5,c.gap):c.sneak?.55:c.gap);
  cases++;
 }
}
assert.deepEqual(api.runDesignPaths(null,{x:0,z:0},{x:0,z:0},10),[]);
assert.deepEqual(api.runDesignPaths({gap:3,dir:0},{x:0,z:0},{x:0,z:0},10),[]);
const e={i:-1,result:'HANDOFF',runConcept:'INSIDE ZONE RIGHT',catchAt:.5,runFrames:Array.from({length:61},(_,i)=>({runner:{x:i/20,z:-5+i/10}}))};
assert(api.designedRunReview(e,{name:'INSIDE ZONE'}));
assert(!api.designedRunReview(e,null));assert(!api.designedRunReview({...e,result:'COMPLETE'},{name:'INSIDE ZONE'}));
assert.deepEqual(api.runReviewTrail(e,.49),[]);
for(let i=0;i<=60;i++){
 const t=.5+i/60,a=api.runReviewTrail(e,t);
 assert(a.every(p=>p.x<=i/20+1e-10&&p.z<=-5+i/10+1e-10));
 assert(Math.abs(a.at(-1).x-i/20)<1e-10);assert(Math.abs(a.at(-1).z-(-5+i/10))<1e-10);
}
const half=api.runReviewTrail(e,.5+1.5/60);assert(Math.abs(half.at(-1).x-.075)<1e-10);
console.log({mirroredLaneCases:cases,filmTimes:63,scope:'display only, no outcome prediction'});
