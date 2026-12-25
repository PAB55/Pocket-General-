'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const s=fs.readFileSync(require.resolve('../index.html'),'utf8');
const f=new Function(s.slice(s.indexOf('function filmQBHasBall('),s.indexOf('function player(p,def,'))+';return filmQBHasBall')();
const pass={i:0,result:'INCOMPLETE',release:1,end:2,snapExchange:{at:.22}};
for(const e of [pass,{...pass,result:'INTERCEPTION',catchAt:1.5},{...pass,result:'COMPLETE',catchAt:1.5}]){
 assert(!f(e,0));assert(!f(e,.219));assert(f(e,.22));assert(f(e,.999));assert(!f(e,1));assert(!f(e,1.5));
}
for(const result of ['HANDOFF','QB RUN','SCRAMBLE']){
 const e={i:-1,result,catchAt:.72,end:2,runFrames:[{}]};
 assert(f(e,0));assert(f(e,.719));assert(!f(e,.72));assert(!f(e,1.3));
}
for(const e of [{i:-1,result:'THROW AWAY',discardFlight:true,release:.9,end:1.8},{i:-1,result:'THROW AWAY',discardFlight:false,end:.9},{i:-1,result:'SACK',end:.9}]){
 assert(f(e,0));assert(f(e,.89));assert(!f(e,.9));
}
for(const e of [null,{i:-1,result:'FIELD GOAL',end:2},{i:-1,result:'PUNT',end:2},{i:-1,result:'PLAY DEAD',end:2},{i:-1,result:'HANDOFF',catchAt:.7,end:2},{i:0,result:'INCOMPLETE',end:2},{i:0,result:'INCOMPLETE',release:1,end:NaN}])assert(!f(e,.3));
assert(!f(pass,-.01));assert(!f(pass,NaN));assert(!f(pass,2));
console.log('Recorded QB marker: snap, pass release, handoff, QB run, scramble, throwaway, sack, unknown/invalid boundaries passed.');
