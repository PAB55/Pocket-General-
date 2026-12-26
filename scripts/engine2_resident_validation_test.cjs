'use strict';
const assert=require('node:assert/strict'), R=require('../engine/engine2-resident-mesh');
let errors=0,draws=0,lost=false,err=0,lossListener;
const noop=()=>{},gl=new Proxy({
 NO_ERROR:0, getError(){errors++;const v=err;err=0;return v},isContextLost:()=>lost,
 getContextAttributes:()=>({depth:true}),getParameter:()=>16,getShaderParameter:()=>true,getProgramParameter:()=>true,
 getAttribLocation:(p,n)=>['aPosition','aNormal','aSurface','iOrigin','iX','iY','iZ','iRadii'].indexOf(n),
 getUniformLocation:(p,n)=>n,drawElementsInstanced(){draws++},vertexAttribDivisor:noop
},{get:(o,k)=>k in o?o[k]:typeof k==='string'&&k.toUpperCase()===k?1:noop});
const canvas={width:630,height:567,addEventListener:(type,fn)=>{if(type==='webglcontextlost')lossListener=fn}};
const batch=R.createResidentBatch(canvas,gl),cam={width:420,height:378,top:80,depth:50,near:1},frame=R.createFrame();
frame.team=Array.from({length:10},()=>[1,1,1]); frame.counts[0]=1;
const go=(a,s,ok=true)=>{assert(batch.begin(canvas.width,canvas.height,cam));assert(batch.submit(frame));assert.equal(batch.flush(a,s),ok)};
assert.equal(batch.flush(),false); assert.equal(errors,0);
go(false,null);go(false,null);assert.equal(errors,2);
go(true,'live');assert.equal(errors,3);
for(let n=0;n<60;n++)go(true,'live');assert.equal(errors,3);
go(true,'flight');go(true,'flight');assert.equal(errors,4);
go(true,'yac');assert.equal(errors,5);
canvas.width++;go(true,'yac');assert.equal(errors,6);
go(false,null);assert.equal(errors,7);
go(true,'yac');assert.equal(errors,8);
err=1282;go(true,'flight',false);assert.equal(errors,9);
go(true,'flight');assert.equal(errors,10);
go(true,'flight');assert.equal(errors,10);
err=1282;go(false,null,false);assert.equal(errors,11);
go(true,'flight');assert.equal(errors,12);
canvas.height++;err=1282;go(true,'flight',false);assert.equal(errors,13);
go(true,'flight');assert.equal(errors,14);
assert(batch.begin(canvas.width,canvas.height,cam));assert(batch.submit(frame));lost=true;assert.equal(batch.flush(true,'flight'),false);assert.equal(errors,14);assert.equal(batch.available,false);
lost=false;lossListener();assert.equal(batch.available,false);assert.equal(batch.flush(),false);
assert(draws>60);
console.log('Stable active frames skip synchronous checks; settled, phase entry, resize, errors and context loss revalidate/fail safely.',{errors,draws});
