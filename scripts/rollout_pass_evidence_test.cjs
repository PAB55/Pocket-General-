'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const html=fs.readFileSync(require.resolve('../index.html'),'utf8');
function get(n){
 const i=html.indexOf('function '+n+'('),end=html.indexOf('\n}',i);
 assert(i>=0&&end>i);return html.slice(i,end+2);
}
const test=new Function(['recordedCatchHeight','rolloutPassEvidence','actualPassExplanation','passFeedbackRows','recordedPlacementEvidence','passFeedbackHTML'].map(get).join('\n')+';return {rolloutPassEvidence,passFeedbackHTML}')();
const e={i:1,result:'INCOMPLETE',release:1.60,end:2.8,rollVisual:{at:.85,dir:-1},pressure:2.2,releaseSeparation:4.4,catchAttempt:{elapsed:.6,separation:1.6,reach:1.1}};
const desc=test.rolloutPassEvidence(e);
assert.match(desc,/Rolled left and released 0\.75s later.*2\.2 yd from the QB.*4\.4 yd at release, 1\.6 yd at the catch attempt/);
assert.match(test.passFeedbackHTML(e,true),/What happened:.*rollout-evidence.*Rollout:/);
assert.doesNotMatch(test.passFeedbackHTML(e),/rollout-evidence/);
assert.doesNotMatch(test.passFeedbackHTML({...e,rollVisual:null},true),/rollout-evidence/);
assert.match(test.rolloutPassEvidence({...e,rollVisual:{at:1.1,dir:1},catchAttempt:null}),/Rolled right and released 0\.50s later.*4\.4 yd away at release/);
assert.doesNotMatch(test.rolloutPassEvidence({...e,catchAttempt:null}),/catch attempt/);
for(const bad of [{...e,i:-1},{...e,rollVisual:{at:1.9,dir:-1}},{...e,rollVisual:{at:.85,dir:0}},{...e,rollVisual:{at:NaN,dir:-1}}])assert.equal(test.rolloutPassEvidence(bad),'');
assert.equal(test.rolloutPassEvidence({...e,pressure:-1,releaseSeparation:NaN}),'Rolled left and released 0.75s later.');
console.log('Rollout Film Room evidence uses measured values and never invents a catch attempt.');
