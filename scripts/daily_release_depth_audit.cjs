'use strict';
// Run entirely on existing Daily Five inputs; never modifies a production resolver.
const fs=require('node:fs'),assert=require('node:assert/strict');
const {calculateSimulation}=require('../engine/simulation-worker.js');
const input=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
assert.equal(new Set(input.map(x=>x.key)).size,input.length);
const sections={},examples={};
const record=(key,c,row,at)=>{
 const d=c.diagnostics,a=d.actualAttempt;
 const v=sections[key]??={throws:0,complete:0,int:0,offTarget:0,contact:0,drops:0,onTargetAttempts:0,onTargetIncomplete:0,expectedAttemptFailures:0,missReasons:{}};
 v.throws++;v.complete+=c.result==='COMPLETE';v.int+=c.result==='INTERCEPTION';v.offTarget+=c.offTarget;v.contact+=c.contact!==null;v.drops+=d.deadReason==='DROPPED PASS';
 if(c.result==='INCOMPLETE')v.missReasons[d.deadReason??'unspecified']=(v.missReasons[d.deadReason??'unspecified']??0)+1;
 if(!c.offTarget&&!c.contact&&a){v.onTargetAttempts++;v.onTargetIncomplete+=c.result==='INCOMPLETE';v.expectedAttemptFailures+=1-a.chance;}
 if(c.result==='INCOMPLETE'&&a&&(key.endsWith('routine')||key.endsWith('open-arrival-wide-reach'))){
  const e=examples[key]??=[];if(e.length<8)e.push({key:row.key,id:row.id,concept:row.input.s[0],coverage:row.input.s[5],release:at,receiver:c.receiver,type:c.type,departure:d.releaseSeparation,depth:d.targetDepth,pressure:d.pressure,arrival:a,reason:d.deadReason});
 }
};
const bins=[.72,.95,1.19,1.50,1.93],attempts={scheduled:0,unavailable:0,availablePairs:0};
for(const row of input)for(const release of bins){
 const job={kind:'throw-probe',release,diagnostics:true},pocket=calculateSimulation(row.input,job);
 const rollout=calculateSimulation({...row.input,extended:true,side:1,ex:.48,scenarioInfo:{...row.input.scenarioInfo,playerRollout:true}},job);
 attempts.availablePairs+=pocket.available&&rollout.available;
 for(const [key,output] of [['pocket',pocket],['roll',rollout]]){
  attempts.scheduled++;
  if(!output.available){attempts.unavailable++;continue;}
  for(const c of output.candidates){
   const d=c.diagnostics,a=d.actualAttempt,open=d.releaseSeparation>=3&&d.targetDepth>=0&&d.targetDepth<=18&&d.pressure>=3;
   record(key+'-all',c,row,release);
   if(d.targetDepth>=25)record(key+'-deep-control',c,row,release);
   if(d.releaseSeparation<2||d.pressure<2.5)record(key+'-tight-or-pressure-control',c,row,release);
   if(!open)continue;
   record(key+'-open-at-release',c,row,release);
   if(!a||c.offTarget||c.contact)continue;
   if(a.separation<1.4)record(key+'-closed-at-attempt',c,row,release);
   if(a.separation>=4.2&&a.height>=1.1&&a.height<=2.45)
    record(key+(a.reach<=.85?'-routine':'-open-arrival-wide-reach'),c,row,release);
  }
 }
}
assert(attempts.availablePairs>0);
console.log(JSON.stringify({scope:'Modeled probes on browser-generated Daily Five game states, not real NFL drop rates. Multiple choices share scenario and release; not independent player attempts.',decks:input.length/5,inputs:input.length,releaseBins:bins,attempts,sections,examples},null,2));
