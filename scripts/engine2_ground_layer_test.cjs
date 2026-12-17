'use strict';
const assert=require('node:assert/strict');
const {createSpriteBatch}=require('../engine/gpu-sprites');
const events=[],noop=()=>{};let allocations=0;
const gl=new Proxy({TRIANGLES:4,TRIANGLE_STRIP:5,getShaderParameter:()=>true,getProgramParameter:()=>true,isContextLost:()=>false,getAttribLocation:(_,n)=>({aPos:0,aUV:1,aColor:2,aPoint:0}[n]),getUniformLocation:(_,n)=>n,
 texSubImage2D(){allocations++;},bufferData(_,data,usage){if(usage===35040)events.push(['upload',data.length]);},STREAM_DRAW:35040,
 drawArrays(t,f,c){events.push(['draw',t,f,c]);}},{get:(o,k)=>k in o?o[k]:typeof k==='string'&&k.toUpperCase()===k?1:noop});
const canvas={width:420,height:378,getContext:()=>gl,addEventListener:noop};
const doc={createElement:()=>({width:0,height:0,getContext:()=>({fillRect:noop,fillText:noop,beginPath:noop,arc:noop,fill:noop,createRadialGradient:()=>({addColorStop:noop})})})};
const batch=createSpriteBatch(canvas,doc,true);
batch.mesh(()=>({available:true,flush(){events.push(['mesh']);return true;}}));
const begin=()=>batch.begin(630,567,420,378)&&batch.setField({top:77,depth:58,los:25,first:35});
assert(begin());
batch.fieldText('30',40,110,56,23);
assert(!batch.groundShadow(-100,80,6,3));
for(let i=0;i<22;i++)assert(batch.groundShadow(80+12*i,160,6,3));
assert(batch.queueMesh(true));batch.ctx.fillRect(12,12,8,8);
assert(batch.flush());assert.equal(batch.stats.quads,24);
assert.equal(batch.stats.drawCalls,2);
assert.deepEqual(events,[['draw',5,0,4],['upload',24*48],['draw',4,0,23*6],['mesh'],['draw',4,23*6,6]]);
assert.equal(allocations,4,'Reuse one soft stamp for all players');
events.length=0;assert(begin());batch.ctx.fillRect(12,12,8,8);
assert(batch.queueMesh());assert(batch.flush());assert.deepEqual(events,[['draw',5,0,4],['upload',48],['mesh'],['draw',4,0,6]]);
assert.equal(batch.stats.drawCalls,1,'Legacy mesh path retains its single sprite call');
events.length=0;assert(begin());batch.ctx.fillRect(12,12,8,8);assert(batch.flush());
assert.deepEqual(events,[['draw',5,0,4],['upload',48],['draw',4,0,6]]);
console.log('Field → soft shadow underlay → 3D mesh → annotations; one atlas texture and one sprite upload. Legacy calls unchanged.');
