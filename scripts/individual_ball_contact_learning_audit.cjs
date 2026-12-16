'use strict';
function verify(worker){
 let checks=0;const check=(x,m)=>{if(!x)throw Error(m);checks++};const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const ledger=(p,t,m,ep,et)=>({schema:1,roles:{coverage:{opportunities:p+t+m,picks:p,tips:t,misses:m,expectedPicks:ep,expectedTips:et}}});
 const fit=l=>worker.contactSkillSnapshot(l,"coverage"),neutral={pick:1,tip:1},high=ledger(16,20,64,8,20),low=ledger(2,20,78,8,20);
 check(same(fit(null),neutral),"missing ledger");check(same(fit(ledger(1,1,2,1,1)),neutral),"warmup");check(same(fit(ledger(8,20,72,8,20)),neutral),"neutral");check(fit(high).pick>1&&fit(low).pick<1,"direction");check(fit(high).tip===1&&fit(low).tip===1,"role outcome separation");check(same(worker.contactSkillSnapshot(high,"rush"),neutral),"role isolation");check(same(fit(ledger(10,20,70,NaN,20)),neutral),"invalid expectation");check(same(fit(ledger(2,20,78,1,20)).pick,1),"rare exposure");
 const odds={pick:.2,tip:.3};check(same(worker.individualContactOdds(odds,neutral),odds),"neutral parity");check(worker.individualContactOdds(odds,fit(high)).pick>.2&&worker.individualContactOdds(odds,fit(low)).pick<.2,"direction odds");check(same(worker.individualContactOdds({pick:0,tip:0},fit(high)),{pick:0,tip:0}),"no manufactured contact");check(worker.individualContactOdds({pick:0,tip:.4},fit(high)).pick===0,"no manufactured pick");check(same(worker.individualContactOdds(odds,{pick:5,tip:1}),odds),"reject excessive skill");for(const p of [0,.1,.6,1])for(const t of [0,(1-p)/2,1-p]){const a=worker.individualContactOdds({pick:p,tip:t},{pick:1.2,tip:.8});check(a.pick>=0&&a.tip>=0&&a.pick+a.tip<=1+1e-12,"probability mass");}
 return checks;
}
function experiment(lab,worker,prior,seed,n){
 const schemes=["Cover 1","Cover 2","Cover 3","Cover 4","Cover 0 blitz","Cover 2 Man"],rows={baseline:[],neutral:[],high:[],low:[]};let parity=0,open=0;
 const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const ledger=(p,t,m)=>({schema:1,roles:{coverage:{opportunities:100,picks:p,tips:t,misses:m,expectedPicks:8,expectedTips:20}}});
 for(let i=0;i<n;i++){
  const q=lab.scenario("individual-ball:"+seed+":"+i,true),v=lab.input(q,schemes[i%6]),release=[1,2,3][Math.floor(i/6)%3],job={kind:"throw-probe",release};
  for(const [j,t] of v.scenarioInfo.defensiveTraits.cv.entries())t.id="db:"+j;
  const b=worker.calculateSimulation(v,job);if(prior){if(!equal(b,prior.calculateSimulation(v,job)))throw Error("Default probe drift");parity++;}
  if(!b.available)continue;open++;
  rows.baseline.push(...b.candidates);
  for(const [k,l] of Object.entries({neutral:ledger(8,20,72),high:ledger(16,20,64),low:ledger(2,20,78)})){
   const x=JSON.parse(JSON.stringify(v));x.scenarioInfo.defensiveTraits.cv.forEach(t=>t.ballContactSkill=worker.contactSkillSnapshot(l,"coverage"));
   const a=worker.calculateSimulation(x,{...job,contactModel:"individual-v1"});if(a.limit!==b.limit||a.contactTime!==b.contactTime||a.candidates.length!==b.candidates.length)throw Error("Upstream physics drift");
   if(k==="neutral"&&!equal(a,b))throw Error("Neutral drift");
   for(let j=0;j<a.candidates.length;j++){const c=a.candidates[j],d=b.candidates[j];if(c.receiver!==d.receiver||c.type!==d.type||!Number.isFinite(c.pickRisk)||c.pickRisk<0||c.pickRisk+c.catchChance>1+1e-8||c.result==="INTERCEPTION"&&c.contact?.kind!=="pick")throw Error("Invalid flight");if(d.pickRisk===0&&c.pickRisk!==0)throw Error("Created risk without baseline opportunity");}
   rows[k].push(...a.candidates);
  }
 }
 const stats=a=>({attempts:a.length,picks:a.filter(c=>c.result==="INTERCEPTION").length,completions:a.filter(c=>c.result==="COMPLETE").length,meanForecast:a.reduce((s,c)=>s+c.pickRisk,0)/Math.max(1,a.length),opportunities:a.reduce((s,c)=>s+c.opportunities,0)});
 return {seed,scenarios:n,open,defaultParity:parity,arms:Object.fromEntries(Object.entries(rows).map(([k,a])=>[k,stats(a)])),scope:"Synthetic uniform skill fixtures, not evidence of learned improvement or real NFL calibration",deploy:false};
}
module.exports={verify,experiment};
if(require.main===module){const fs=require('node:fs'),path=require('node:path'),root=path.join(__dirname,'..'),worker=require('../engine/simulation-worker.js'),source=fs.readFileSync(path.join(root,'index.html'),'utf8'),lab=require('./diverse_physics_lab.cjs').createDiverseLab(source,worker,require('./physics_self_play.cjs').createLab);console.log(JSON.stringify({checks:verify(worker),...experiment(lab,worker,process.argv[4]?require(path.resolve(process.argv[4])):null,Number(process.argv[2]||99185),Number(process.argv[3]||18))},null,2));}
