'use strict';
const assert=require('node:assert/strict');
const {createSpriteBatch}=require('../engine/gpu-sprites.js');
const calls={lookups:0,draws:[],uniforms:[],attributes:[]},noop=()=>{};
const gl=new Proxy({TRIANGLES:4,TRIANGLE_STRIP:5,getShaderParameter:()=>true,getProgramParameter:()=>true,isContextLost:()=>false,getAttribLocation:(_,n)=>{calls.lookups++;return {aPos:0,aUV:1,aColor:2,aPoint:0}[n]},getUniformLocation:(_,n)=>{calls.lookups++;return n},drawArrays:(...a)=>calls.draws.push(a),uniform2f:(...a)=>calls.uniforms.push(a),vertexAttribPointer:(...a)=>calls.attributes.push(a)},{get:(o,k)=>k in o?o[k]:typeof k==='string'&&k.toUpperCase()===k?1:noop});
const canvas={width:420,height:378,getContext:()=>gl,addEventListener:noop},doc={createElement:()=>({width:0,height:0,getContext:()=>({fillRect:noop,beginPath:noop,arc:noop,fill:noop})})};
const batch=createSpriteBatch(canvas,doc);
assert.equal(calls.lookups,5);
for(let i=0;i<10;i++){
 assert.equal(batch.begin(630,567,420,378),true);
 assert.equal(batch.setField({top:75+i,depth:50,los:35,first:45}),true);
 batch.ctx.fillRect(1,2,3,4);
 assert.equal(batch.flush(),true);
 assert.equal(calls.lookups,9);
 assert.deepEqual(calls.draws.slice(-2),[[5,0,4],[4,0,6]]);
 assert.deepEqual(calls.attributes.slice(-3).map(a=>[a[0],a[1],a[4],a[5]]),[[0,2,32,0],[1,2,32,8],[2,4,32,16]]);
}
console.log('Shader locations resolved once; geometry and attribute bindings preserved.');
// Actual mesh queue records submission once only on qualified active phase.
const {createPerformanceMonitor}=require('../engine/performance.js');
globalThis.PGPerf=createPerformanceMonitor(10);
const preview=createSpriteBatch(canvas,doc,true);let flushes=0;
assert(preview.mesh(()=>({available:true,flush(){flushes++;return true}})));
for(const phase of [null,'live','film','yac',null]){
 assert(preview.begin(630,567,420,378));
 assert(preview.queueMesh(false,phase));
 assert(preview.flush());
}
assert.equal(flushes,5);
assert.equal(PGPerf.snapshot().previewStages.submit.n,2);
delete globalThis.PGPerf;
console.log('Optional mesh submission timing is active-only and does not alter draws.');

// Optional smoothing test must not disable the mesh or change standard defaults.
for(const [mesh,edge,expect] of [[false,true,false],[true,true,true],[true,false,false]]){
 let actual=null;const surface={...canvas,getContext(_,attrs){actual=attrs;return gl;}};
 const test=createSpriteBatch(surface,doc,mesh,edge);
 assert.equal(actual.antialias,expect);
 assert(test.begin(630,567,420,378));assert(test.flush());
 if(mesh)assert(test.mesh(()=>({available:true,flush(){return true;}})));
}
console.log('Edge smoothing is isolated from mesh enablement; defaults preserved.');
