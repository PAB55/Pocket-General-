'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..'),src=fs.readFileSync(path.join(root,'index.html'),'utf8');
const lib=require(path.join(root,'engine/gpu-sprites.js'));
const project=new Function('const cl=(x,a,b)=>Math.max(a,Math.min(b,x));'+src.split('\n').find(l=>l.startsWith('function all22Project('))+';return all22Project;')();
let checks=0;
for(const width of [320,390,420,768])for(const depth of [28,42,58,68])for(const top of [12,33,89])for(const u of [0,.125,.5,.75,1]){
 const height=width*.9,z=top-u*depth,v=.68*u/(1-.32*u),side=80/3;
 const left=project({x:-side,z},width,height,top,depth),right=project({x:side,z},width,height,top,depth);
 const oldSpan=(width-4)*.70/(1-.32*u),span=right.x-left.x;
 assert(left.x>=2-1e-9 && right.x<=width-2+1e-9); // Keep both sidelines and boundary labels visible.
 if(u<.75)assert(span>oldSpan);
 assert(Math.abs(left.y-height*v)<1e-8);
 for(const x of [-side,-23,0,23,side]){
  const p=project({x,z},width,height,top,depth),back=lib.fieldWorldAt(p.x,p.y,width,height,top,depth);
  assert(Math.abs(back.x-x)<1e-9);assert(Math.abs(back.yard-z)<1e-9);checks++;
 }
}
console.log({projectedWorldRoundTrips:checks,farWidthBefore:.70,farWidthAfter:.83});
