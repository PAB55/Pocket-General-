'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const ui=fs.readFileSync(require.resolve('../index.html'),'utf8');
const a=ui.indexOf('function screenBall('),b=ui.indexOf('function playFeedback(',a);
assert(a>=0&&b>a);
const source=ui.slice(a,b);
const build=new Function('flags','g','document',`
 const cl=(v,l,h)=>Math.max(l,Math.min(h,v)),{helmet,engine2DriveRequested,engine2SharedSurface,engine2FrameActive}=flags;
 const engine2Params=new URLSearchParams(flags.params||''),gpuFrameActive=true,gpuLayers={batch:{ctx:g}};
 const visibleBall=(e,t)=>({p:{x:t*20,y:t*9,k:1,visible:true},height:t*2});
 const project=p=>p;
 ${source}
 return {drawFlight,followFlightBall,ballSprite};
`);
function mock(){
 const trace=[];
 const ctx=new Proxy({}, {get(o,k){if(k in o)return o[k];return (...args)=>trace.push([k,...args.map(x=>typeof x==='object'?'canvas':x)]);},set(o,k,v){o[k]=v;trace.push([k,v]);return true;}});
 const doc={createElement:()=>({getContext:()=>ctx})};
 return {ctx,doc,trace};
}
const flags={engine2DriveRequested:true,engine2SharedSurface:true,engine2FrameActive:true};
function run(extra={}){
 const {ctx,doc,trace}=mock(),f=build({...flags,...extra},ctx,doc);
 f.drawFlight({release:1,travel:1,end:1.7,type:'lob'},1.4);
 return {f,trace,ball:trace.findLast(a=>a[0]==='drawImage'),tail:trace.filter(a=>a[0]==='strokeStyle'&&a[1].startsWith('#ffe5a4'))};
}
const vivid=run(),classic=run({params:'engine2ball=classic'});
assert(vivid.f.followFlightBall());
const fullGame=run({engine2DriveRequested:false});
assert(fullGame.f.followFlightBall(),'Full-game shared 3D uses the same contrasting ball art');
assert.deepEqual(fullGame.trace,vivid.trace);
for(const flags of [{helmet:true},{engine2DriveRequested:false,engine2SharedSurface:false},{engine2SharedSurface:false},{engine2FrameActive:false}]){
 const arm=run(flags);assert(!arm.f.followFlightBall());
 if(!flags.helmet)assert.deepEqual(arm.trace,classic.trace,'Non-preview path must paint exactly as before');
}
assert.deepEqual(vivid.trace.filter(a=>a[0]==='translate')[0],classic.trace.filter(a=>a[0]==='translate')[0]);
assert.equal(vivid.tail.length,8);assert.equal(classic.tail.length,8);
assert.equal(vivid.tail.at(-1)[1],'#ffe5a4ad');assert.equal(classic.tail.at(-1)[1],'#ffe5a470');
assert(vivid.ball[4]>classic.ball[4]);
assert.equal(vivid.trace.filter(a=>a[0]==='arc').length,0,'Contrasting sprite replaces the halo');
assert.equal(classic.trace.filter(a=>a[0]==='arc').length,1);
assert.equal(vivid.f.ballSprite(-1,true),vivid.f.ballSprite(-.99,true));
assert.notEqual(vivid.f.ballSprite(-1,true),vivid.f.ballSprite(1));
console.log('3D pass cue: identical ball position, bounded cached art, no extra tail segments, other modes unchanged.');
