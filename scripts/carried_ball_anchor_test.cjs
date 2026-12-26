'use strict';
const fs=require('fs'),assert=require('assert/strict'),root=require('path').resolve(__dirname,'..'),html=fs.readFileSync(root+'/index.html','utf8'),source=html.slice(html.indexOf('function carrierPalmWeight('),html.indexOf('// Finish the drawn pass at contact before tucking it into the carrier'));
const cl=(v,a,b)=>Math.max(a,Math.min(b,v)),w=new Function('cl',source+'return carrierPalmWeight')(cl),e={result:'COMPLETE',catchAt:2,end:5,deadReason:'TACKLED',height:()=>1},p={x:4,z:15},pal={rootX:4,rootZ:15,x:123,y:45,worldX:4.4,worldZ:15.6};
assert.equal(w(e,2,p,pal,34,66),1);assert.equal(w(e,2,p,null,34,66),0);assert.equal(w(e,1.99,p,pal,34,66),0);assert.equal(w({...e,goalLineBall:true},2.5,p,pal,34,66),0);assert.equal(w({...e,pickSixAtCatch:true},2.5,p,pal,34,66),0);assert.equal(w({...e,result:'INCOMPLETE'},2.5,p,pal,34,66),0);assert.equal(w(e,5,p,pal,34,66),0);assert.equal(w(e,2.5,{x:4,z:15.02},pal,34,66),0);
assert.equal(w({...e,result:'HANDOFF',height:null},2,p,pal,34,66),0);assert(w({...e,result:'HANDOFF',height:null},2.06,p,pal,34,66)>.49);assert.equal(w({...e,result:'HANDOFF',height:null},2.12,p,pal,34,66),1);
let prior=1,max=0;for(let k=0;k<=240;k++){let at=4.76+k/1000,z=w(e,at,p,pal,34,66);assert(z<=prior+1e-12);max=Math.max(max,prior-z);prior=z;}assert(max<.007);
for(const axis of ['own','goal','sideline']){
 let values=[];for(let k=0;k<=200;k++){const margin=k/100,t=axis==='goal'?{x:0,z:66-margin}:axis==='own'?{x:0,z:-34+margin}:{x:26.65-margin,z:15},h={...pal,rootX:t.x,rootZ:t.z,worldX:t.x+.4,worldZ:t.z+.6};values.push(w(e,3,t,h,34,66));}
 assert(values[0]===0&&values.at(-1)===1);assert(values.every((x,i)=>i===0||x>=values[i-1]-1e-10));assert(Math.max(...values.slice(1).map((x,i)=>x-values[i]))<.022);
}
console.log('Actual owner/pose validation and physical-plane guards; smooth boundary/terminal envelopes, handoff starts at legacy contact marker.');
const getWorld=new Function('cl',html.slice(html.indexOf('function carriedPalmWorld('),html.indexOf('function visibleCarriedPalm('))+'return carriedPalmWorld')(cl);
const world={...pal,worldY:1.2};
assert.equal(w(e,4.99,p,world,34,66),1);assert.equal(w({...e,goalLineBall:true},2,p,world,34,66),0);
for(const x of [26.4,26.64,26.65,26.66,27]){
 const root={x,z:65.9},a={...world,rootX:x,rootZ:root.z,worldX:x+.8,worldZ:root.z+.7};
 const q=getWorld(a,root,34,66);assert(q.x<=Math.max(26.65,x)&&q.z<=66&&q.y===a.worldY);
}
for(const z of [65.7,65.9,66,66.1,66.2]){
 const root={x:0,z},a={...world,rootX:0,rootZ:z,worldX:.4,worldZ:z+.6},q=getWorld(a,root,34,66);
 assert(q.z<=Math.max(66,z)&&q.y===a.worldY);
}
assert.equal(getWorld({...world,worldY:-.28},p,34,66).y,.035);
console.log('World palm clip retains hand height and only allows a plane crossing as far as the authoritative carrier.');
