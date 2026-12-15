'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
function verify(s,worker,createLab){
 const a=s.split('\n'),get=n=>{const i=a.findIndex(l=>l.startsWith('function '+n+'('));if(i<0)throw Error(n);return a[i].endsWith('}')?a[i]:a.slice(i,a.findIndex((l,j)=>j>i&&l==='}')+1).join('\n')};
 const api=new Function('const cl=(v,a,b)=>Math.max(a,Math.min(b,v));'+['observedCutSample','observePositionalPolicy','positionalPolicySnapshot','positionalActionBias'].map(get).join('\n')+';return {observedCutSample,observePositionalPolicy,positionalPolicySnapshot,positionalActionBias}')();
 const frames=Array.from({length:12},(_,i)=>({runner:{x:2-i*.1,z:-3+i*.2},rx:[{x:2-i*.1,z:i*.2}],cv:[{x:6,z:4}],ru:[]}));
 const ev={result:'HANDOFF',i:-1,runFrames:frames,learnedCuts:[{context:'gap-open',action:'outside',start:0,end:11}]},sample=api.observedCutSample(ev);
 assert.equal(sample.action,'outside');assert.equal(sample.i,4);assert.equal(sample.context,'gap-open');
 const rb={pos:'RB'},wr={pos:'WR'};assert(!api.observePositionalPolicy(wr,sample,'0'));for(let i=0;i<50;i++)assert(api.observePositionalPolicy(rb,{...sample,reward:1},String(i)));
 assert(api.positionalActionBias(api.positionalPolicySnapshot(rb),'gap-open',1,3)>0);assert.equal(api.positionalActionBias(api.positionalPolicySnapshot(rb),'run-open',1,3),0);
 const yac=api.observedCutSample({...ev,result:'COMPLETE',i:0,learnedCuts:[{context:'yac-open',action:'inside',start:0,end:11}]});assert.equal(yac.i,0);assert(api.observePositionalPolicy(wr,yac,'a'));assert(!api.observePositionalPolicy(wr,yac,'a'));assert.equal(api.observedCutSample({...ev,learnedCuts:[{...ev.learnedCuts[0],end:3}]}),null);
 const lab=createLab(s,worker),stats={neutral:0,learned:0,changed:0,observed:0};for(let i=0;i<24;i++){const q=lab.scenario('cut-physics:'+i,true),v=lab.input(q,'Cover 3'),r=worker.calculateSimulation(v),timeline=worker.packSimulation(r),event={i:-1,result:'HANDOFF',gain:0,score:0,end:.65};const a=worker.calculateSimulation(v,{kind:'run',timeline,event}),t=JSON.parse(JSON.stringify(v));t.RECEIVERS[4][6]={'gap-open':{inside:-.45,outside:.45,hold:0},'gap-congested':{inside:-.45,outside:.45,hold:0}};const b=worker.calculateSimulation(t,{kind:'run',timeline,event});stats.neutral++;stats.learned++;if(JSON.stringify(a.runFrames)!==JSON.stringify(b.runFrames))stats.changed++;if(api.observedCutSample(a))stats.observed++;}assert(stats.changed>0);assert(stats.observed>0);
 return {passed:true,selectedActionNotInferred:true,contextIsolation:true,positionIsolation:true,shortIntervalRejected:true,physicalRunCases:stats};
}
module.exports=verify;if(require.main===module){const root=path.join(__dirname,'..');console.log(verify(fs.readFileSync(path.join(root,'index.html'),'utf8'),require('../engine/simulation-worker.js'),require('./physics_self_play.cjs').createLab));}
