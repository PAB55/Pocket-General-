'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const pick=name=>src.match(new RegExp('^function '+name+'\\([^\\n]*\\)\\{[^]*?^\\}','m'))[0];
const mesh=pick('helmetMesh'),camera=pick('helmetCamera');
const start=mesh.indexOf(' // Every animated vertex'),end=mesh.indexOf(' const clamp=',start);
assert(start>=0&&end>start);
const exact=mesh.slice(0,start)+mesh.slice(end).replace('vs.every(v=>depth(v)>=camera.near)?vs:clip(vs)','clip(vs)');
const mk=s=>new Function(camera+'\n'+s+'\nreturn {helmetCamera,helmetMesh}')();
const {helmetCamera,helmetMesh:optimized}=mk(mesh),{helmetMesh:reference}=mk(exact);
let seed=90317;const r=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const inputs=[];
for(let i=0;i<3700;i++){
 const w=[320,393,420][i%3],h=[374,450][i%2],yaw=(r()-.5)*50;
 const c=helmetCamera({x:(r()-.5)*32,z:-6+r()*3},yaw,w,h);
 const z=(r()-.18)*55,side=(r()-.5)*58;
 const p={x:c.x+c.sin*z+c.cos*side,z:c.z+c.cos*z-c.sin*side};
 const pose={pace:.1+r()*9,heading:{x:r()-.5,z:r()-.5},run:r(),cycle:r()*30,plant:r(),tackle:i%4===0?1:r(),catchBlend:r(),engaged:i%3===0,carry:i%2===0,contact:{x:p.x+r()-0.5,z:p.z+r()-0.5}};
 const uniform=i%5===0?{jersey:'#aaaaaa',helmet:'#ff0000',edge:'#111111',highlight:'#ffffff',trim:'#ff0000',pants:'#cccccc'}:null;
 inputs.push([p,pose,uniform,i%2===0,i%3===0,c]);
}
let visible=0,offscreen=0,faces=0;
for(const args of inputs){
 const a=reference(...args),b=optimized(...args);
 assert.deepEqual(b,a);
 if(a.length)visible++;else offscreen++;
 faces+=a.length;
}
assert(visible>300&&offscreen>300);
const timed=f=>{const t=performance.now();let n=0;for(const args of inputs)n+=f(...args).length;assert.equal(n,faces);return performance.now()-t;};
const a=[],b=[];
for(let i=0;i<5;i++){if(i%2){b.push(timed(optimized));a.push(timed(reference));}else{a.push(timed(reference));b.push(timed(optimized));}}
const median=a=>Math.round(a.slice().sort((x,y)=>x-y)[2]*10)/10;
console.log({cases:inputs.length,visible,offscreen,faces,timeMs:{reference:median(a),optimized:median(b)}});
