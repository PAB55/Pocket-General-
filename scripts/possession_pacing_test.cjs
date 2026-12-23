'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const get=n=>{const a=source.indexOf('function '+n+'('),b=source.indexOf('\n}',a)+2;assert(a>=0&&b>a);return source.slice(a,b);};
const rate=new Function(get('presentationRate')+'\n'+get('playbackRateAt')+';return playbackRateAt;')();
for(const speed of [.9,1,1.1]){
 const e={i:0,release:1,catchAt:1.2};
 assert.equal(rate('live',1,e,true,'daily',speed),speed);
 assert.equal(rate('flight',1,e,true,'daily',speed),speed);
 for(const catchAt of [1.05,1.12,1.18,1.65]){
  const play={...e,catchAt};
  assert.equal(rate('flight',catchAt,play,true,'daily',speed),rate('yac',catchAt,play,true,'daily',speed));
  for(let k=0;k<60;k++){
   const t=catchAt+k/120,next=t+1/120;
   const a=rate('yac',t,play,true,'daily',speed),b=rate('yac',next,play,true,'daily',speed);
   assert(b>=a&&b-a<.035);assert(b<=1.5);
  }
  assert.equal(rate('yac',catchAt+.6,play,true,'daily',speed),1.5);
 }
 const run={i:-1,catchAt:1};assert.equal(rate('scramble',1,run,true,'daily',speed),speed);
 assert.equal(rate('scramble',1.6,run,true,'daily',speed),1.5);
 for(const phase of ['live','flight','yac','scramble']){
  assert.equal(rate(phase,1.2,e,true,'coach',speed),phase==='live'?speed:1);
  assert.equal(rate(phase,1.2,e,false,'daily',speed),phase==='live'?speed:1);
 }
}
console.log('Continuous daily playback at release, catch and scramble; normal/elite timing unchanged.');
