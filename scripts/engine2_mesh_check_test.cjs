'use strict';
const assert=require('node:assert/strict');
const {createHelmetBatch}=require('../engine/helmet-gpu.js');

let ms=0;
Object.defineProperty(globalThis,'performance',{value:{now:()=>ms}});
function fixture(shared,bounded){
 const calls=[],events={},state={lost:false,error:0,polls:0};
 const shaderCalls=new Set(['getShaderParameter','getProgramParameter','getUniformLocation']);
 const objects=new Set(['createShader','createProgram','createBuffer']);
 const gl=new Proxy({NO_ERROR:0,getContextAttributes:()=>({depth:true}),getAttribLocation:()=>0,
  isContextLost:()=>state.lost,getError:()=>{state.polls++;const e=state.error;state.error=0;return e;}
 },{get(t,key){
  if(key in t)return t[key];
  if(key===key.toUpperCase())return key;
  if(shaderCalls.has(key))return ()=>true;
  if(objects.has(key))return ()=>({});
  return (...args)=>calls.push([key,...args.map(x=>ArrayBuffer.isView(x)?Array.from(x):x)]);
 }});
 const canvas={width:100,height:100,getContext:()=>gl,addEventListener:(name,fn)=>events[name]=fn};
 const batch=createHelmetBatch(canvas,shared?gl:null,bounded);
 const begin=(w=100)=>assert(batch.begin(w,100,{width:100,height:100,near:1}));
 const paint=()=>assert(batch.submit([{color:0xff2200,points:[{x:0,y:0,depth:2},{x:0,y:8,depth:3},{x:8,y:0,depth:4}]}]));
 const frame=(w)=>{begin(w);paint();return batch.flush();};
 calls.length=0;
 return {batch,canvas,state,events,calls,frame,begin,paint};
}
const ordinary=fixture(true,false), variant=fixture(true,true), standalone=fixture(false,true);
for(let n=0;n<=24;n++){
 ms=n*8;
 for(const {frame} of [ordinary,variant,standalone])assert(frame());
}
assert.equal(ordinary.state.polls,25);
assert.equal(standalone.state.polls,25);
assert.equal(variant.state.polls,3);
assert.deepEqual(ordinary.calls,variant.calls);
const broken=fixture(true,true);
ms=0;assert(broken.frame());
broken.state.error=1280;
for(let n=1;n<12;n++){ms=n*10;assert(broken.frame());}
ms=120;assert.equal(broken.frame(),false);assert.equal(broken.state.polls,2);
const quiet=fixture(true,true);
ms=0;assert(quiet.frame());ms=199;assert(quiet.frame());
quiet.state.error=1280;ms=200;assert.equal(quiet.frame(),false);
const resized=fixture(true,true);
ms=0;assert(resized.frame());resized.state.error=1280;
resized.canvas.width=96;
assert.equal(resized.frame(96),false);
const lost=fixture(true,true);
assert(lost.frame());lost.begin();lost.paint();lost.state.lost=true;
assert.equal(lost.batch.flush(),false);assert.equal(lost.state.polls,1);
const notified=fixture(true,true);
assert(notified.frame());notified.begin();notified.paint();
let cancelled=false;
notified.events.webglcontextlost({preventDefault(){cancelled=true;}});
assert(cancelled);assert.equal(notified.batch.flush(),false);assert.equal(notified.state.polls,1);
console.log('Shared polling: identical GL commands, frame/time/resize bounds, immediate loss and unchanged standalone/default cadence');
