'use strict';
const assert=require('node:assert/strict'),path=require('node:path');
const {fixture}=require('./open_pocket_audit.cjs');
// Keep the original defender-only comparison pinned; offensive competition has its own test.
const source=require('node:child_process').execFileSync('git',['show','15f9415006fb6f4bb95f9143c34e7189b942e9922100a0e3e921abcb91b76762:engine/simulation-worker.js'],{cwd:path.join(__dirname,'..'),encoding:'utf8'});
function previous(s){
 return s.replace(/^\/\/ A downfield defensive tip[^]*?^function resolvePassFlight\(/m,'function resolvePassFlight(')
 .replace('passContact=null,tipRecovery=null,contactOpportunities=[]','passContact=null,contactOpportunities=[]')
 .replace(/^     const secondary=odds.tip[^]*?^     if\(recovered>largestPick\)\{largestPick=recovered;forecastPickPoint=secondary.point;\}/m,"     let p=survival*odds.pick;forecastRisk+=p;forecastTip+=survival*odds.tip;survival*=Math.max(0,1-odds.pick-odds.tip);\n     if(p>largestPick){largestPick=p;forecastPickPoint=ball;}")
 .replace(/^     if\(roll<odds.pick\+odds.tip\)\{\n[^]*?^     }/m,"     if(roll<odds.pick+odds.tip){blocked=true;reason=d.rusher&&nearLine?'BATTED AT LINE':'PASS DEFLECTED';deflection={at:elapsed,point:ball,height:z};passContact={kind:'tip',rusher:d.rusher,nearLine,defender:d.i,at:elapsed,point:ball};break;}")
 .replace('if(tipRecovery)e.tipRecovery=tipRecovery;','')
 .replace('tipRecovery:actual.tipRecovery??null,','');
}
const load=s=>{const m={exports:{}};new Function('module',s)(m);return m.exports;};
const before=load(previous(source)),after=load(source);
function audit(seed,n){
 const r={seed,options:0,initialTips:0,eligibleDownfieldTips:0,secondaryAttempts:0,secured:0,forecastAddedRisk:0,baselinePicks:0,updatedPicks:0,checkedReturns:0,fits:[]};
 for(let i=0;i<n;i++){
  const input=fixture(i,seed);
  // Bidirectional progression; all receivers and trajectories tested.
  if(i%5===0)input.mir=-1;
  if(i%9===2){input.extended=true;input.ex=.82;input.side=i%2?1:-1;input.scenarioInfo.playerRollout=true;}
  for(const release of [.72,1.06,1.43,1.94,2.33]){
   const at=Math.round(release*60)/60; const opt={kind:'throw-probe',release:at,diagnostics:true,evidence:true};
   const a=before.calculateSimulation(input,opt),b=after.calculateSimulation(input,opt);
   assert.equal(a.limit,b.limit);assert.equal(a.contactTime,b.contactTime);assert.equal(a.candidates.length,b.candidates.length);
   for(let j=0;j<a.candidates.length;j++){
    const x=a.candidates[j],y=b.candidates[j],{tipRecovery,...yd}=y.diagnostics,{diagnostics,...beforeCore}=x,{diagnostics:_,...afterCore}=y;
    r.options++;r.baselinePicks+=x.result==='INTERCEPTION';r.updatedPicks+=y.result==='INTERCEPTION';
    assert.equal(x.offTarget,y.offTarget);assert.equal(x.catchChance,y.catchChance);
    assert.deepEqual(x.contact,y.contact);assert.deepEqual(x.evidence,y.evidence);
    assert(y.pickRisk+1e-10>=x.pickRisk);
    r.forecastAddedRisk+=y.pickRisk-x.pickRisk;
    if(x.contact?.kind==='tip'){
     r.initialTips++;
     if(!x.contact.rusher&&x.contact.point.z>=4)r.eligibleDownfieldTips++;
    }
    if(tipRecovery){
     r.secondaryAttempts++;
     assert.equal(x.contact.kind,'tip');assert.equal(x.result,'INCOMPLETE');assert.equal(x.contact.rusher,false);
     assert(x.contact.point.z>=4&&x.contact.defender!==tipRecovery.defender);
     assert(tipRecovery.time-x.contact.at>=.16-1e-8&&tipRecovery.height>=.65&&tipRecovery.reach<=.72);
    }
    if(tipRecovery?.secured){
     r.secured++;
     assert.equal(y.result,'INTERCEPTION');
     if(r.checkedReturns<5){
      const e=after.calculateSimulation(input,{kind:'render-pass-timeline',receiver:y.receiver,type:y.type,releaseTick:Math.round(release*60)});
      // The worker's playable lab accepts tick-aligned releases. Only compare when the probe was aligned, too.
      if(Math.abs(Math.round(at*60)-at*60)<1e-8){
       assert.equal(e.play.result,'INTERCEPTION');
       assert.equal(e.entities[e.play.owner].team,'defense');
       assert(Math.abs(e.play.arrival-at-tipRecovery.time)<1e-8);
       r.checkedReturns++;
      }
     }
     if(r.fits.length<3)r.fits.push({index:i,seed:input.seedPlay,release,receiver:y.receiver,type:y.type,tip:x.contact.at,arrival:tipRecovery.time,height:tipRecovery.height,reach:tipRecovery.reach});
    }else{
     assert.equal(x.result,y.result);
     assert.deepEqual({...beforeCore,pickRisk:0},{...afterCore,pickRisk:0});
     assert.deepEqual(yd,diagnostics);
    }
   }
  }
 }
 assert.equal(r.updatedPicks-r.baselinePicks,r.secured);
 return r;
}
if(require.main===module){
 const n=Number(process.env.TIP_DRILL_N??64);
 const groups=[271939,391847,589007].map(s=>audit(s,n));
 const totals=Object.fromEntries(['options','initialTips','eligibleDownfieldTips','secondaryAttempts','secured','baselinePicks','updatedPicks','forecastAddedRisk','checkedReturns'].map(k=>[k,groups.reduce((a,r)=>a+r[k],0)]));
 console.log(JSON.stringify({scope:'Three paired synthetic cohorts; rare event counts are not NFL calibration.',totals,groups},null,2));
 assert(totals.secured>0&&totals.secondaryAttempts>=totals.secured);
}
module.exports={previous,audit};
