'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const {fixture}=require('./open_pocket_audit.cjs');
const {createPlayTimeline}=require('../engine/engine2-timeline.js');
const after=require('../engine/simulation-worker');
function run(before,seed,n=64){
 const r={seed,throws:0,tips:0,receiverAttempts:0,receiverCatches:0,displacedPicks:0,untippedChanges:0,extraForecastCatchMass:0,retainedPossession:0,fixtures:[]};
 for(let i=0;i<n;i++){
  const b=fixture(i,seed);if(i%5===0)b.mir=-1;
  if(i%9===2){b.extended=true;b.ex=.82;b.side=i%2?1:-1;b.scenarioInfo.playerRollout=true;}
  for(const releaseTick of [43,64,86,116,140]){
   const at=releaseTick*(1/60),opt={kind:'throw-probe',release:at,diagnostics:true,evidence:true};
   const u=before.calculateSimulation(b,opt),v=after.calculateSimulation(b,opt);
   assert.equal(u.limit,v.limit);assert.equal(u.contactTime,v.contactTime);
   assert.equal(u.candidates.length,v.candidates.length);
   for(let j=0;j<u.candidates.length;j++){
    const x=u.candidates[j],y=v.candidates[j],off=y.diagnostics.tipRecovery?.offense===true,changed=y.result!==x.result;
    r.throws++;r.tips+=x.contact?.kind==='tip';r.extraForecastCatchMass+=y.catchChance-x.catchChance;
    assert.deepEqual(x.contact,y.contact);
    assert.deepEqual(x.evidence,y.evidence);
    assert.equal(x.diagnostics.executionChance,y.diagnostics.executionChance);
    assert.equal(x.offTarget,y.offTarget);
    assert(y.catchChance>=x.catchChance-1e-9);
    assert(y.pickRisk<=x.pickRisk+1e-9);
    assert(y.catchChance+y.pickRisk<=1+1e-9);
    if(changed)assert(off&&x.contact?.kind==='tip'&&x.result!=='COMPLETE');
    if(!off)assert.equal(x.result,y.result);
    if(!off)continue;
    const tip=y.diagnostics.tipRecovery;
    assert.equal(x.contact.kind,'tip');assert.equal(tip.receiver,y.receiver);assert(tip.time-x.contact.at>=.16-1e-9&&tip.height>=.65&&tip.reach<=.72);
    assert.equal(y.result==='COMPLETE',tip.secured);
    r.receiverAttempts++;r.receiverCatches+=tip.secured;r.displacedPicks+=x.result==='INTERCEPTION'&&y.result!=='INTERCEPTION';
    if(tip.secured&&r.retainedPossession<6){
     const result=after.calculateSimulation(b,{kind:'render-pass-timeline',receiver:y.receiver,type:y.type,releaseTick});
     const view=createPlayTimeline(result),arrival=view.play.arrival;
     assert.equal(view.play.result,'COMPLETE');
     assert.equal(view.play.owner,1+y.receiver);
     assert(Math.abs(arrival-at-tip.time)<1e-8,JSON.stringify({i,seed,releaseTick,label:y.type,receiver:y.receiver,arrival,wanted:at+tip.time,tip,result:result.play,x:y.contact}));
     if(view.limit>arrival)assert.equal(view.possessionAt((arrival+view.limit)/2),'offense');
     r.retainedPossession++;
     if(r.fixtures.length<2)r.fixtures.push({index:i,releaseTick,receiver:y.receiver,type:y.type,arrival,afterCatch:view.limit>arrival});
    }
   }
  }
 }
 return r;
}
if(require.main===module){
 const source=process.argv[2]?fs.readFileSync(process.argv[2],'utf8'):require('node:child_process').execFileSync('git',['show','15f9415006fb6f4bb95f9143c34e7189b942e9922100a0e3e921abcb91b76762:engine/simulation-worker.js'],{cwd:require('node:path').join(__dirname,'..'),encoding:'utf8'});
 const m={exports:{}};new Function('module',source)(m);
 const reports=[271939,391847,705533].map(s=>run(m.exports,s,Number(process.env.OFF_TIP_N??60)));
 const totals=Object.fromEntries(['throws','tips','receiverAttempts','receiverCatches','displacedPicks','extraForecastCatchMass','retainedPossession'].map(k=>[k,reports.reduce((a,r)=>a+r[k],0)]));
 console.log(JSON.stringify({scope:'Three matched synthetic cohorts; not NFL calibration.',totals,reports},null,2));
 assert(totals.receiverCatches>0&&totals.retainedPossession>0);
}
module.exports={run};
