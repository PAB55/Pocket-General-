'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const extract=name=>source.match(new RegExp('^function '+name+'\\([\\s\\S]*?^}', 'm'))[0];
const {snapPresentation,projectSnap}=new Function(`
const cl=(x,a,b)=>Math.max(a,Math.min(b,x)),mix=(a,b,u)=>a+(b-a)*u;
let helmet,read,draw;const readFieldView=()=>read;
const project=p=>({x:p.x*5,y:p.z*6,k:1,visible:true});
const drawFootball=(...args)=>{draw=args};
${['snapPresentation','sampleSnapExchange','drawSnapFlight'].map(extract).join('\n')}
return {snapPresentation,projectSnap:(e,t,h,r)=>{helmet=h;read=r;draw=null;drawSnapFlight(e,t);return draw}};
`)();
const model={at:.3,from:{x:0,z:0},to:{x:0,z:-6}};
assert.equal(snapPresentation('live',0,false,false,null,model),model);
for(const stage of ['pre','motion','choose','flight','yac','scramble','post','film']){
 assert.equal(snapPresentation(stage,.1,false,false,null,model),null);
}
assert.equal(snapPresentation('live',.3,false,false,null,model),null);
assert.equal(snapPresentation('live',.12,true,false,null,model),null);
assert.equal(snapPresentation('live',.12,false,true,null,model),null);
assert.equal(snapPresentation('live',.12,false,true,model,null),model);
const near=projectSnap(model,.299999,false,false);
assert(Math.hypot(near[0]-4,near[1]+41)<1e-6);
assert(Math.abs(near[2]-2.4)<1e-6);
assert.equal(projectSnap(model,.3,false,false),null);
assert(Math.abs(projectSnap(model,.299999,true,false)[0])<1e-9);
assert.deepEqual(projectSnap(model,.15,false,false),projectSnap(model,.15,false,true));
console.log('Presentation-only gate, active flight, and exact All-22 receiving-marker endpoint passed');
