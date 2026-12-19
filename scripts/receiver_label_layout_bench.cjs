'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),{performance}=require('node:perf_hooks');
const layout=file=>{
 const s=fs.readFileSync(file,'utf8'),i=s.indexOf('function labelOverlap('),j=s.indexOf('function tacticalTagSpec(',i);
 assert(i>=0&&j>i);
 return new Function('cl',s.slice(i,j)+';return placeReceiverTags;')((x,a,b)=>Math.max(a,Math.min(b,x)));
};
const old=layout(process.argv[2]),next=layout(require.resolve('../index.html'));
let state=443011;
const rng=()=>((state=Math.imul(1664525,state)+1013904223>>>0)/2**32);
const cases=Array.from({length:2000},(_,n)=>{
 const width=[320,390,420][n%3],height=[228,320,358,378][n%4],pre=n%4===0,busy=n%5!==0;
 const cx=rng()*width,cy=rng()*height;
 const tags=Array.from({length:n%6},(_,i)=>({i,x:busy?cx+(rng()-.5)*100:rng()*width,y:busy?cy+(rng()-.5)*65:rng()*height,
  r:6+rng()*9,w:17+rng()*50,h:13+rng()*12,selected:i===n%4,label:String(i)}));
 const obstacles=Array.from({length:n%23},()=>({x:busy?cx+(rng()-.5)*140:rng()*width,y:busy?cy+(rng()-.5)*100:rng()*height,w:8+rng()*20,h:11+rng()*22}));
 return [tags,obstacles,width,height,pre];
});
for(const f of cases)assert.deepEqual(next(...f),old(...f));
const bench=[];
for(let i=0;i<300;i++){
 const t=[];
 for(const a of i%2?[1,0]:[0,1]){
  const fn=[old,next][a],at=performance.now();
  for(let k=0;k<100;k++)fn(...cases[(i*100+k)%cases.length]);
  t[a]=(performance.now()-at)/100;
 }
 if(i>=40)bench.push(t);
}
const q=(v,p)=>v.sort((a,b)=>a-b)[Math.floor((v.length-1)*p)];
console.log({cases:cases.length,pairs:bench.length,p50ms:[0,1].map(a=>q(bench.map(x=>x[a]),.5)),
 p95ms:[0,1].map(a=>q(bench.map(x=>x[a]),.95)),pairedMedianSavedMs:q(bench.map(x=>x[0]-x[1]),.5)});
