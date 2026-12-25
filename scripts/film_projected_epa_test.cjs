'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8'),PGRecordedEPA=require('../engine/recorded-epa.js');
const take=(a,b)=>source.slice(source.indexOf(a),source.indexOf(b,source.indexOf(a)));
const api=new Function('window','const cl=(x,a,b)=>Math.max(a,Math.min(b,x)),isCampaign=()=>false;'+
 take('function interceptionSpot(', 'function calculateEPA(')+
 take('function calculateRecordedEPA(', 'function epaFmt(')+
 take('function projectedPlayEPA(', 'function refineRead(')+
 ';return {projectedPlayEPA,settledSnapEPA};')({PGRecordedEPA});
const state={down:3,need:8,spot:46,clock:{quarter:4,seconds:25}};
const catchPlay={result:'COMPLETE',gain:11,end:3.2};
const miss={result:'INCOMPLETE',end:2.2};
const pick={result:'INTERCEPTION',target:{z:13},end:1.7};
const events=[catchPlay,miss,pick],snap=events.map(e=>api.settledSnapEPA(e,state));
assert.equal(snap[2].next.p,41);assert.equal(snap[2].next.sign,-1);
assert.equal(api.projectedPlayEPA(.66,.1,events,state),.66*snap[0].value+(1-.66-.1)*snap[1].value+.1*snap[2].value);
assert.equal(api.projectedPlayEPA(1,0,[catchPlay,null,null],state),snap[0].value);
assert.equal(api.projectedPlayEPA(0,0,[null,miss,null],state),snap[1].value);
assert.equal(api.projectedPlayEPA(0,1,[null,null,pick],state),snap[2].value);
assert.equal(api.projectedPlayEPA(.5,.1,[catchPlay,miss,null],state),null);
assert.equal(api.projectedPlayEPA(.5,.8,events,state),null);
assert.equal(api.projectedPlayEPA(.5,.1,events,{...state,clock:{quarter:5,seconds:80}}),null);
assert.equal(api.projectedPlayEPA(.5,.1,events,{...state,clock:null}),null);
assert.equal(api.projectedPlayEPA(1,0,[catchPlay],{...state,clock:{quarter:4,seconds:3}}),-PGRecordedEPA.ep(3,8,46,3));
assert.match(source,/filmEPA=projectEPA===true\?projectedPlayEPA/);
assert.match(source,/readOptions\(e\.release,true\)/);
assert.match(source,/readOptions\(e\.release\?\?e\.end,true\)/);
assert.doesNotMatch(take('function rankReads(','function readOptions('),/filmEPA/);
assert.doesNotMatch(take('function updateTracking(','const epTables'),/filmEPA/);
console.log('Film EPA: common recorded model, outcome weighting, missing and overtime handling, and grade/stat separation passed');
