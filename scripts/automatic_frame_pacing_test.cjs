'use strict';
const fs=require('fs'),assert=require('assert/strict');
const src=fs.readFileSync(require.resolve('../index.html'),'utf8');
const helpers=src.slice(src.indexOf('function newCadenceSample('),src.indexOf('function captureCadence('));
const auto=src.slice(src.indexOf('function chooseMobileDensity('),src.indexOf('function captureActiveDraw('));
const {newCadenceSample,sampleLiveCadence,chooseAutoDensity}=new Function(helpers+auto+';return {newCadenceSample,sampleLiveCadence,chooseAutoDensity};')();
const fresh={key:null,slowSnaps:0};
function make(ms,backend='gpu-field:780×702'){let s=newCadenceSample(),now=0;sampleLiveCadence(s,now,'live',backend);for(const d of ms){now+=d;sampleLiveCadence(s,now,'live',backend)}return s;}
const fast=Array(70).fill(17),slow=Array(48).fill(41),lowPower=Array(48).fill(33.3),draw={n:55,sum:110,slow:0};
for(const backend of ['gpu-field','gpu-engine2-preview']){
 const a=make(slow,backend+':780×702'),first=chooseAutoDensity(2,1,fresh,a,draw);
 assert.equal(first.cap,2,'Never increase despite cheap JS draws and bad frame delivery');
 assert.equal(first.stable,0);assert.equal(first.slowSnaps,1);
 const second=chooseAutoDensity(first.cap,first.stable,first,a,draw);
 assert.equal(second.cap,1.75);assert.equal(second.reason,'frame cadence');
 const thirty=chooseAutoDensity(2,1,fresh,make(lowPower,backend+':780×702'),draw);
 assert.equal(thirty.cap,2,'Stable 30Hz neither downshifts nor raises');
 const judder=make(Array.from({length:70},(_,i)=>i%2?33.4:16.7),backend+':780×702');
 const j1=chooseAutoDensity(2,0,fresh,judder,draw);assert.equal(j1.cap,2);assert.equal(j1.slowSnaps,1);
 const j2=chooseAutoDensity(j1.cap,j1.stable,j1,judder,draw);assert.equal(j2.cap,1.75);assert.equal(j2.reason,'frame cadence');
 const mostlyFast=make(Array.from({length:70},(_,i)=>i%10?16.7:33.4),backend+':780×702');
 assert.equal(chooseAutoDensity(2,0,j1,mostlyFast,draw).cap,2);
 const healthy=make(fast,backend+':780×702'),h1=chooseAutoDensity(2,0,fresh,healthy,draw);
 assert.equal(h1.cap,2);assert.equal(h1.stable,1);
 const h2=chooseAutoDensity(2,h1.stable,h1,healthy,draw);
 assert.equal(h2.cap,2.25);
 const once=make([...fast.slice(0,35),90,...fast.slice(35)],backend+':780×702');
 assert.equal(chooseAutoDensity(2,0,fresh,once,draw).cap,2,'Single isolated stall is not sustained pressure');
 assert.equal(chooseAutoDensity(2,1,fresh,make([17,41,41],backend+':780×702'),draw).cap,2,'No upshift on sparse samples');
 const expensive=chooseAutoDensity(2,0,fresh,healthy,{n:50,sum:900,slow:40});assert.equal(expensive.cap,1.75);assert.equal(expensive.reason,'draw cost');
 assert.equal(chooseAutoDensity(2,1,fresh,{...healthy,mixed:true},draw).cap,2);
 assert.equal(chooseAutoDensity(1.5,0,first,a,draw).cap,1.5);
}
console.log('Both GPU paths: cadence-based Auto downward gate, healthy upshift, stable 30Hz, isolated, mixed and sparse controls passed.');
