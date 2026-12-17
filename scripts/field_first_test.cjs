'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const get=n=>source.match(new RegExp('^function '+n+'\\([^\\n]*\\)\\{[\\s\\S]*?^\\}','m'))[0];
const api=new Function('const cl=(v,a,b)=>Math.max(a,Math.min(b,v));'+
 ['dailyPlayReveal','fieldSnapOutcome','applyPassingDecision','eventPose'].map(get).join('\n')+
 'return {fieldSnapOutcome,applyPassingDecision,eventPose};')();
const play={spot:47,need:8,coverage:'Cover 3',concept:'YANKEE',actual:{name:'X',route:'post',type:'lob',release:2.07}};
const attempt={reach:1.1,separation:2.9,elapsed:1.5};
const miss={result:'INCOMPLETE',gain:0,deadReason:'DIFFICULT CATCH · INCOMPLETE',i:0,type:'lob',release:2.07,end:3.9,catchAttempt:attempt};
const r=api.fieldSnapOutcome({...play,...miss},miss);
assert.equal(r.outcome,'INCOMPLETE');assert.match(r.detail,/1\.1 yd.*2\.9 yd/);
assert.match(api.fieldSnapOutcome({...play,...miss},{...miss,offTarget:true}).detail,/missed its target/);
assert.match(api.fieldSnapOutcome({...play,...miss},{...miss,catchAttempt:null}).detail,/didn’t get a reachable/);
const projection={score:199,read:80,timing:39,pass:20,eyeScore:20,chains:40,prob:.71,risk:.015,
 result:'COMPLETE',gain:999,end:999,catchAttempt:{forged:true},passContact:{forged:true},type:'touch',release:999};
for(const result of ['INCOMPLETE','COMPLETE','INTERCEPTION']){
 const receipt={...miss,result,gain:result==='COMPLETE'?23:0,passContact:result==='INTERCEPTION'?{kind:'pick'}:null};
 const raw=structuredClone(receipt);
 assert.equal(api.applyPassingDecision(receipt,projection),199);
 for(const key of Object.keys(raw))assert.deepEqual(receipt[key],raw[key],key);
 assert.equal(receipt.score,199);assert.equal(receipt.prob,.71);
}
assert(api.eventPose(miss,3.57,'rx',0,7).catchBlend>.8);
assert(!api.eventPose(miss,3.57,'rx',0,7).carry);
assert.equal(api.eventPose(miss,3.57,'rx',1,7).catchBlend,0);
assert.equal(api.eventPose({...miss,catchAttempt:null},3.57,'rx',0,7).catchBlend,0);
assert.equal(api.eventPose(miss,4.4,'rx',0,7).catchBlend,0);
console.log('Three outcome receipts keep the same decision grade; real attempts alone animate a reach.');
