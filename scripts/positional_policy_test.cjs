'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
function verify(s){
 const a=s.split('\n'),get=n=>{const i=a.findIndex(l=>l.startsWith('function '+n+'('));if(i<0)throw Error(n);return a[i].endsWith('}')?a[i]:a.slice(i,a.findIndex((l,j)=>j>i&&l==='}')+1).join('\n')};
 const api=new Function("const cl=(v,a,b)=>Math.max(a,Math.min(b,v));"+['positionalPolicySnapshot','observePositionalPolicy','positionalMotionSample','positionalActionBias'].map(get).join('\n')+';return {positionalPolicySnapshot,observePositionalPolicy,positionalMotionSample,positionalActionBias}')();
 const p={pos:'RB'},other={pos:'RB'},sample={context:'run-open',action:'inside',reward:1};
 assert.equal(api.positionalActionBias(api.positionalPolicySnapshot(p),'run-open',5,2),0);
 for(let i=0;i<7;i++)assert(api.observePositionalPolicy(p,sample,String(i)));
 assert.equal(api.positionalActionBias(api.positionalPolicySnapshot(p),'run-open',5,2),0);
 for(let i=7;i<60;i++)assert(api.observePositionalPolicy(p,sample,String(i)));
 assert(!api.observePositionalPolicy(p,sample,'59'));const learned=api.positionalPolicySnapshot(p);
 assert(learned['run-open'].inside>0&&learned['run-open'].inside<=.45);
 assert.equal(api.positionalActionBias(learned,'run-congested',5,2),0);assert.equal(api.positionalActionBias(api.positionalPolicySnapshot(other),'run-open',5,2),0);
 assert.equal(JSON.stringify(learned),JSON.stringify(api.positionalPolicySnapshot(JSON.parse(JSON.stringify(p)))));
 for(let i=60;i<160;i++)api.observePositionalPolicy(p,{...sample,reward:0},String(i));assert(api.positionalPolicySnapshot(p)['run-open'].inside<0);
 const frames=[{runner:{x:5,z:0},cv:[{x:5,z:4}]},{runner:{x:2,z:5},cv:[{x:8,z:5}]}],observed=api.positionalMotionSample(frames,4,'run');assert.equal(observed.action,'inside');assert.equal(observed.context,'run-open');assert(observed.reward>.5);
 assert(!api.observePositionalPolicy({pos:'WR'},sample,'1'));assert(!api.observePositionalPolicy(p,{...sample,reward:NaN},'1'));
 assert(s.includes('e.positionalExperience=capturePositionalExperience(e)'));assert(s.includes('observePositionalPolicy(p,sample,c.year'));
 return {passed:true,neutralStart:true,minimumEvidence:true,contextIsolation:true,saveRoundtrip:true,reversal:true,observed};
}
module.exports=verify;if(require.main===module)console.log(verify(fs.readFileSync(path.join(__dirname,'../index.html'),'utf8')));
