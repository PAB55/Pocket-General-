'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const source=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8'),a=source.indexOf('function recordedPlacementEvidence('),b=source.indexOf('function coachHTML(',a);
const {recordedPlacementEvidence:placement,passFeedbackHTML:render}=new Function('const actualPassExplanation=()=>null,rolloutPassEvidence=()=>"",passFeedbackRows=()=>[];'+source.slice(a,b)+';return {recordedPlacementEvidence,passFeedbackHTML};')();
const off={i:3,offTarget:true,intendedTarget:{x:-1,z:7},target:{x:2,z:11},result:'INCOMPLETE'};
for(const record of [off,{...off,result:'COMPLETE',catchAttempt:{reach:.9}},{...off,passContact:{kind:'tip'}}]){
 assert.match(placement(record),/^5\.0 yd from the intended spot/);
 assert.match(render(record,true),/Off-target placement:<\/b> 5\.0 yd/);
 assert(!render(record).includes('placement-evidence'));
}
for(const record of [{...off,target:null},{...off,offTarget:false},{...off,i:-1},{...off,target:off.intendedTarget},{...off,target:{x:2,z:'11'}},{...off,target:{x:NaN,z:11}}]){
 assert.equal(placement(record),'');
 assert(!render(record,true).includes('placement-evidence'));
}
console.log('Film Room placement uses only recorded aim points, independent of reach and the final result.');
