'use strict';
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..'),src=fs.readFileSync(path.join(root,'index.html'),'utf8');
const lines=src.split('\n'),fn=n=>lines.find(x=>x.startsWith('function '+n+'('));
const {all22Project,tacticalDepth,cameraWindow,rearCameraMargin}=new Function([
 'const FIELD_YARDS=100,END_ZONE=10,BACKFIELD_YARDS=8,NORTH_YARDS=58,REAR_MARGIN=2;let VIEW_YARDS=58;',
 'const qb=()=>({z:-5}),cl=(x,a,b)=>Math.max(a,Math.min(b,x));',
 ...['all22Project','rearCameraMargin','tacticalDepth','cameraWindow'].map(fn),
 'return {all22Project,tacticalDepth,cameraWindow:(los,focus=0)=>{VIEW_YARDS=tacticalDepth(los,-5);return cameraWindow(los,focus)},rearCameraMargin};'
].join('\n'))();
const {fieldWorldAt}=require(path.join(root,'engine/gpu-sprites.js'));
for(let los=80;los<=99;los++){
 const depth=tacticalDepth(los,-5),low=cameraWindow(los,-5),top=low+depth;
 const field=(x,absolute)=>all22Project({x,z:absolute-los},420,378,top,depth);
 const goal=field(0,100),rear=field(0,110),qb=field(0,los-5);
 const edge=(field(37/12,110).x-field(-37/12,110).x)/(37/6);
 assert(rear.y-edge*.55*(45/3)>0,los+' clips uprights');
 assert(goal.y-rear.y>42 && qb.y<378,los+' clips a landmark');
 const left=field(-80/3,105),right=field(80/3,105);
 assert(Math.abs(fieldWorldAt(goal.x,goal.y,420,378,top+los,depth).yard-100)<1e-9);
 assert(Math.abs(fieldWorldAt(rear.x,rear.y,420,378,top+los,depth).yard-110)<1e-9);
 const x=p=>fieldWorldAt(p.x,p.y,420,378,top+los,depth).x;
 assert(Math.abs(x(right)-x(left)-160/3)<1e-9);
}
for(let los=1;los<=70;los++)assert.equal(rearCameraMargin(los),2);
console.log('20 red-zone spots: regulation 10-yard × 53⅓-yard world geometry and both goalpost tips visible.');
