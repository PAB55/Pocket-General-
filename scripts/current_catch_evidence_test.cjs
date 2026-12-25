'use strict';
// Current-engine physical catch evidence, independent of retired source-rewrite
// comparisons. Synthetic scenarios, not NFL tracking or user distributions.
const assert=require('node:assert/strict');
const W=require('../engine/simulation-worker.js');
const {fixture}=require('./open_pocket_audit.cjs');
const known=require('./fixtures/short-rollout-arrival.json');
const seeds=process.env.CATCH_EVIDENCE_SAMPLE==='holdout'?[673923,975103,1209823]:[1260901,832721,441129];
const times=process.env.CATCH_EVIDENCE_SAMPLE==='holdout'?[.75,1.30,2.10]:[.92,1.19,1.75];
const groups={};let total=0,frames=0,unavailable=0,parity=0;
const unit=x=>Number.isFinite(x)&&x>=0&&x<=1;
function group(k,c){
 const g=groups[k]??={n:0,completed:0,picks:0,drops:0,attemptsWithEvidence:0,catchProbability:0};
 g.n++;g.completed+=+(c.result==='COMPLETE');g.picks+=+(c.result==='INTERCEPTION');
 g.drops+=+(c.diagnostics.deadReason==='DROPPED PASS');
 if(c.diagnostics.actualAttempt){g.attemptsWithEvidence++;g.catchProbability+=c.diagnostics.actualAttempt.chance;}
}
for(const {input,side,at,receiver,expected} of known){
 const roll={...input,extended:true,ex:.5,side,scenarioInfo:{...input.scenarioInfo,playerRollout:true}};
 const c=W.calculateSimulation(roll,{kind:'throw-probe',release:at,diagnostics:true}).candidates.find(c=>c.receiver===receiver&&c.type==='bullet');
 assert.equal(c.result,expected);assert.equal(c.offTarget,false);assert.equal(c.contact,null);
 assert(c.diagnostics.actualAttempt?.reach<=.55);
 assert.equal(c.diagnostics.deadReason,expected==='COMPLETE'?'CATCH':'DROPPED PASS');
}
for(const seed of seeds)for(let i=0;i<48;i++)for(const release of times){
 const x=fixture(i,seed);
 if(i%6===2||i%6===3){x.extended=true;x.ex=.55;x.side=i%6===2?-1:1;x.scenarioInfo.playerRollout=true;x.scenarioInfo.smoothRollout=true;}
 if(i%12===0)x.s[3]=6;if(i%6===4)x.difficulty=1;if(i%5===2)x.RECEIVERS[1][2]=65;if(i%5===3)x.RECEIVERS[1][2]=85;
 const job={kind:'throw-probe',release},r=W.calculateSimulation(x,{...job,diagnostics:true});
 frames++;
 if(i%8===0){
  const plain=W.calculateSimulation(x,job);
  assert.deepEqual({...r,candidates:r.candidates.map(({diagnostics,...rest})=>rest)},plain,'collecting evidence must not alter outcomes');parity++;
 }
 if(!r.available){unavailable++;assert.equal(r.candidates.length,0);continue;}
 assert.equal(r.candidates.length,15);
 assert.equal(new Set(r.candidates.map(c=>c.receiver+':'+c.type)).size,15);
 for(const c of r.candidates){
  total++;const d=c.diagnostics,a=d.actualAttempt;
  assert(unit(c.catchChance)&&unit(c.pickRisk)&&unit(d.executionChance));
  assert(c.catchChance+c.pickRisk<=1+1e-9,'mutually exclusive catch and pick probabilities');
  assert(Number.isFinite(d.pressure)&&Number.isFinite(d.releaseSeparation)&&Number.isFinite(d.travel)&&d.travel>0);
  if(a){assert(unit(a.chance)&&a.reach>=0&&a.reach<=1.45+1e-9&&a.separation>=0&&a.height>=.35&&a.height<=3.05&&a.elapsed>0);}
  if(d.deadReason==='CATCH'){assert.equal(c.result,'COMPLETE');assert(a);}
  if(c.result==='COMPLETE'&&!a)assert.equal(d.deadReason,'CATCH OFF DEFLECTION');
  if(c.result==='INTERCEPTION'){assert(['INTERCEPTION','INTERCEPTION OFF DEFLECTION'].includes(d.deadReason)&&c.contact);assert.equal(c.contact.kind,d.deadReason==='INTERCEPTION'?'pick':'tip');}
  if(d.deadReason==='DROPPED PASS'){
   assert.equal(c.result,'INCOMPLETE');assert.equal(c.offTarget,false);assert.equal(c.contact,null);
   assert(a&&a.reach<=.85&&a.separation>=3,'a drop requires reachable uncontested arrival');
  }
  if(d.deadReason==='CONTESTED PASS BREAKUP'){assert(a&&a.separation<1.4);assert.equal(c.result,'INCOMPLETE');}
  if(d.deadReason==='OFF TARGET · DIFFICULT CATCH'){assert(c.offTarget&&a);assert.equal(c.result,'INCOMPLETE');}
  if(d.deadReason==='DIFFICULT CATCH · INCOMPLETE'){assert(a&&(a.reach>.85||a.separation<3));assert.equal(c.result,'INCOMPLETE');}
  group('all',c);
  if(d.pressure>=2.5&&d.releaseSeparation>=3){
   group('openAtRelease',c);
   if(!c.offTarget&&a){
    if(a.reach<=.85&&a.separation>=4.2&&a.height>=1.1&&a.height<=2.45){
     assert.equal(c.contact,null);
     assert(['CATCH','DROPPED PASS'].includes(d.deadReason));
     group('routineAtArrival',c);group(x.extended?'routineRollout':'routinePocket',c);
    }else if(a.reach>.85||a.separation<3){group('difficultAtArrival',c);}
   }
  }
 }
}
for(const g of Object.values(groups)){g.completionRate=g.completed/g.n;g.meanAttemptChance=g.attemptsWithEvidence?g.catchProbability/g.attemptsWithEvidence:null;}
assert(total>=5000&&parity>=50&&groups.routinePocket.n>=40&&groups.routineRollout.n>=80&&groups.difficultAtArrival.n>=200);
assert.equal(groups.routineAtArrival.picks,0);
assert(groups.routineAtArrival.completionRate>groups.difficultAtArrival.completionRate,'routine arrival must be more catchable than a difficult arrival');
assert(groups.routineAtArrival.meanAttemptChance>groups.difficultAtArrival.meanAttemptChance,'the physics receive window must carry distinct odds');
console.log(JSON.stringify({scope:'Current engine synthetic evidence; not NFL calibration. No historical source rewriting.',seeds,times,total,frames,unavailable,parity,knownShortRollouts:known.length,groups},null,2));
