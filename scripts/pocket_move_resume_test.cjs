'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const get=(a,b)=>src.slice(src.indexOf('function '+a+'('),src.indexOf('function '+b+'('));
const harness=new Function('hidden','anchored',`
 const document={hidden},performance={now:()=>1500},resetPlaybackClock=()=>playbackStamp=null;
 let playbackStamp=300,hiddenAt=null,raf=99,lastCanceled;
 const cancelAnimationFrame=id=>lastCanceled=id,requestAnimationFrame=()=>30,tick=()=>{};
 ${get('resumePlayback','packLiveTimeline')}
 ${get('playbackStep','resetPlaybackClock')}
 resumePlayback(anchored);
 return {first:playbackStep(.55,playbackStamp,1516.6),hiddenAt,lastCanceled,raf,playbackStamp};
`);
for(const hidden of [false,true])for(const anchored of [true,false]){
 const r=harness(hidden,anchored);
 assert.equal(r.lastCanceled,99);
 assert.equal(r.raf,hidden?99:30);
 assert.equal(r.hiddenAt,hidden?1500:null);
 assert.equal(r.playbackStamp,!hidden&&anchored?1500:null);
 assert(Math.abs(r.first.at-(!hidden&&anchored?.5666:.55))<1e-9);
}
assert(src.includes('liveControls();},true);\n}\nfunction choose(i)'));
assert(src.includes("after();resumePlayback(fromVisibleAnchor);"));
console.log('Only a visible committed pocket move advances on the first frame; hidden waits and other resume behavior unchanged.');
