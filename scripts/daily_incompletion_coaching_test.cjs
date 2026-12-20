'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const source=fs.readFileSync(require.resolve('../index.html'),'utf8');
const extract=n=>{
 const a=source.indexOf('function '+n+'('),b=source.indexOf('\n}',a);
 assert(a>=0&&b>a);return source.slice(a,b+2);
};
const api=new Function('const footballReadValue=e=>e?.decisionValue;'+['recordedCatchHeight','actualPassExplanation','commandMargin','conciseCoaching'].map(extract).join('\n')+';return {actualPassExplanation,conciseCoaching};')();
const review={actual:{name:'Slot',route:'out',type:'touch',sep:4,release:1},best:{i:1,type:'touch'}};
const pass={i:1,type:'touch',result:'INCOMPLETE',release:1,end:2,decisionValue:1.5,best:{i:1,type:'touch',decisionValue:1.5}};
function explain(event){return api.conciseCoaching(event,review,api.actualPassExplanation(event));}
const drop=explain({...pass,deadReason:'DROPPED PASS',catchAttempt:{elapsed:.85,separation:4.2,reach:.3}});
assert.match(drop,/recorded a drop.*4\.2 yd to the nearest defender.*0\.3 yd from receiver to ball.*Decision: Your read was comparable/);
const miss=explain({...pass,offTarget:true});
assert.match(miss,/off target and didn’t give the receiver a catch attempt/);
assert.doesNotMatch(miss,/recorded a drop/);
const tip=explain({...pass,passContact:{kind:'tip',rusher:true,nearLine:true,at:.22},gradeParts:{trajectoryComparable:true,bestTrajectory:'lob',trajectoryGap:.2}});
assert.match(tip,/rusher batted this pass at the line.*Decision: Use a lob/);
const bad=explain({...pass,best:null,deadReason:'DIFFICULT CATCH',catchAttempt:{elapsed:1,separation:2,reach:1.2}});
assert.match(bad,/catch window was difficult.*Decision: The decision grade is separate/);
assert.match(api.conciseCoaching(pass,review),/fell incomplete/);
assert.doesNotMatch(api.conciseCoaching(pass,review),/What happened:/);
console.log('Four incompletion evidence/decision cases and unchanged standard coaching passed.');
