'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const s=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const line=s.split('\n').filter(l=>l.startsWith('function all22Project(')).join('\n');
const block=s.slice(s.indexOf('const yardStencilCache='),s.indexOf('function paintArcadeField(){'));
const noop=()=>{},calls=[],ctx={save:noop,restore:noop,translate:noop,rotate:noop,drawImage(...a){calls.push(a)},beginPath:noop,moveTo:noop,lineTo:noop,stroke:noop,closePath:noop,fill:noop};
const doc={createElement:()=>({getContext:()=>ctx})};
const cl=(x,a,b)=>Math.max(a,Math.min(b,x));
const api=new Function('document','cl',line+';const P=(x,z)=>({x,z}),project=p=>all22Project(p,420,378,50,58);'+block+';return {yardNumberLayout,yardNumberStamp,drawYardNumber};')(doc,cl);
for(let y=10;y<100;y+=10)for(const side of [-1,1]){
 const n=api.yardNumberLayout(y,side);assert.equal(n.value,String(Math.min(y,100-y)));assert.equal(n.arrow,y===50?0:y<50?-1:1);assert(Math.abs(Math.abs(n.centerX)+n.height/2-(80/3-12))<1e-9);assert.equal(n.angle,-side*Math.PI/2);assert.equal(Math.sign(-Math.sin(n.angle)),side);
 api.drawYardNumber(ctx,y,side,25);
}
assert.equal(calls.length,18);assert(calls.every(a=>a[3]>0&&a[4]>0));assert.equal(api.yardNumberStamp('40'),api.yardNumberStamp('40'));
assert(s.includes('drawYardNumber(g,y,side,los)')&&s.includes('drawYardNumber(batch.ctx,yard,side,los)'));
console.log('18 field-number cases passed; shared Canvas/WebGL rendering');
