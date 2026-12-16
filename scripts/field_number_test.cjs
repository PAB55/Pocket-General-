'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const s=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const line=s.split('\n').filter(l=>l.startsWith('function all22Project(')).join('\n');
const block=s.slice(s.indexOf('const yardStencilCache='),s.indexOf('function paintArcadeField(){'));
const noop=()=>{},calls=[],transforms=[],ctx={save:noop,restore:noop,scale:noop,translate:noop,rotate:noop,transform(...a){transforms.push(a)},drawImage(...a){calls.push(a)},beginPath:noop,moveTo:noop,lineTo:noop,stroke:noop,closePath:noop,fill:noop};
const doc={createElement:()=>({getContext:()=>ctx})};
const cl=(x,a,b)=>Math.max(a,Math.min(b,x));
const api=new Function('document','cl',line+';const fieldArtHD=()=>false,W=420,H=378,P=(x,z)=>({x,z}),project=p=>all22Project(p,420,378,50,58);'+block+';return {yardNumberLayout,yardNumberStamp,drawYardNumber};')(doc,cl);
for(let y=10;y<100;y+=10)for(const side of [-1,1]){
 const n=api.yardNumberLayout(y,side);assert.equal(n.value,String(Math.min(y,100-y)));assert.equal(n.arrow,y===50?0:y<50?-1:1);assert(Math.abs(Math.abs(n.centerX)+n.height/2-(80/3-12))<1e-9);assert.equal(n.side,side);
 api.drawYardNumber(ctx,y,side,25);
}
assert.equal(calls.length,18);assert(calls.every(a=>a[3]>0&&a[4]>0));assert.equal(api.yardNumberStamp('40'),api.yardNumberStamp('40'));
assert.equal(api.yardNumberStamp("40",true).width,288);assert.equal(api.yardNumberStamp("40",true).height,192);assert.notEqual(api.yardNumberStamp("40",true),api.yardNumberStamp("40"));
assert.equal(transforms.length,18);assert(transforms.every(a=>a.every(Number.isFinite)));
for(let j=0;j<18;j+=2){const a=transforms[j],b=transforms[j+1];assert(a[1]>0&&b[1]<0);assert(a[2]<0&&b[2]>0);}
assert(s.includes('drawGoalPylons(batch.ctx,los,bottom,top)')&&s.includes('drawGoalPylons(g,los,low,high)'));assert(s.includes('fieldNumerals(g,y,side,los)')&&s.includes('fieldNumerals(batch.ctx,yard,side,los)'));
console.log('18 field-number cases passed; shared Canvas/WebGL rendering');
