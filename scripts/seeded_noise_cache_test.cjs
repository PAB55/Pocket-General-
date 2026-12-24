'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),root=path.join(__dirname,'..');
const get=s=>s.split('\n').find(l=>l.startsWith('function noise(k)'));
const main=get(fs.readFileSync(path.join(root,'index.html'),'utf8')),worker=get(fs.readFileSync(path.join(root,'engine/simulation-worker.js'),'utf8'));assert.equal(main,worker);
const api=new Function("let seedPlay;"+main+";return {set:v=>seedPlay=v,noise,cache:()=>noise.cache.size}")();
const original=(seed,k)=>{let x=Math.sin((seed+13)*93.783+k*78.233)*43758.5453;return x-Math.floor(x)};
let checked=0;
for(const seed of [0,1,4294967295,753414965,-13,42,753414965,undefined]){
 api.set(seed);
 for(let j=0;j<9000;j++){
  const k=j<32?[0,-0,-1,1,960,1091,1093,2081,14113,NaN,Infinity,-Infinity,1.25,5.1][j%14]:Math.imul(j,2654435761);
  assert(Object.is(api.noise(k),original(seed,k)));assert(Object.is(api.noise(k),original(seed,k)));checked+=2;
 }
 assert(api.cache()<=8192);
}
api.set(19);api.noise(1);assert.equal(api.cache(),1);api.set(20);api.noise(1);assert.equal(api.cache(),1);
console.log(JSON.stringify({checked,cacheBound:8192,seedReset:true,bitExact:true}));
