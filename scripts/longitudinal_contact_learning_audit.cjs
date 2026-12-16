'use strict';
function collect(lab,worker,prior,seed,n){
 const schemes=["Cover 1","Cover 2","Cover 3","Cover 4","Cover 0 blitz","Cover 2 Man"],pool=[];let open=0,parity=0;
 for(let i=0;i<n;i++){
  const q=lab.scenario("contact-pool:"+seed+":"+i,true),v=lab.input(q,schemes[i%6]),job={kind:"throw-probe",release:[1,2,3][Math.floor(i/6)%3]};
  const a=worker.calculateSimulation(v,job);
  if(prior){if(JSON.stringify(a)!==JSON.stringify(prior.calculateSimulation(v,job)))throw Error("Probe parity");parity++;}
  if(!a.available)continue;open++;
  const b=worker.calculateSimulation(v,{...job,evidence:true});
  for(let j=0;j<b.candidates.length;j++){
   const {evidence,...c}=b.candidates[j];if(JSON.stringify(c)!==JSON.stringify(a.candidates[j])||evidence.length!==c.opportunities)throw Error("Evidence changed outcome");
   for(const e of evidence)if(!e.rusher&&e.pickChance+e.tipChance>0){if(e.pickChance<0||e.tipChance<0||e.pickChance+e.tipChance>1+1e-9)throw Error("Odds");pool.push({pick:e.pickChance,tip:e.tipChance});}
  }
 }
 if(pool.length<30)throw Error("Insufficient physical contacts");
 return {seed,n,open,parity,pool};
}
function longitudinal(worker,train,test,seeds,players=12,checkpoints=[50,200,800],holdout=500){
 const rng=seed=>{let x=seed>>>0||1;return()=>{x^=x<<13;x^=x>>>17;x^=x<<5;return(x>>>0)/4294967296}};
 const draw=(r,p)=>{let u=r();return u<p.pick?0:u<p.pick+p.tip?1:2};
 const empty=()=>({schema:1,roles:{coverage:{opportunities:0,picks:0,tips:0,misses:0,expectedPicks:0,expectedTips:0}}});
 const record=(ledger,p,y)=>{const a=ledger.roles.coverage;a.opportunities++;a[["picks","tips","misses"][y]]++;a.expectedPicks+=p.pick;a.expectedTips+=p.tip;};
 const snap=l=>worker.contactSkillSnapshot(l,"coverage");
 const score=(p,y)=>{const a=[p.pick,p.tip,Math.max(0,1-p.pick-p.tip)];return {brier:a.reduce((s,x,j)=>s+(x-Number(y===j))**2,0),log:-Math.log(Math.max(1e-12,a[y]))};};
 // A separate, conservative candidate suppresses small departures from neutral.
 const guarded=l=>{const a=l.roles.coverage,v=snap(l),shrink=(actual,expected,m)=>{const z=Math.abs(actual-expected)/Math.sqrt(Math.max(1,expected));return 1+(m-1)*Math.max(0,Math.min(1,(z-1.5)/2));};return {pick:shrink(a.picks,a.expectedPicks,v.pick),tip:shrink(a.tips,a.expectedTips,v.tip)};};
 const reports=[];
 for(const world of ["neutral","heterogeneous"])for(const n of checkpoints){
  const accum=Object.fromEntries(["baseline","fixedExpectation","adaptiveExpectation","guarded"].map(k=>[k,{brier:0,log:0,mae:0,n:0,players:0,capped:0}]));let cases=0;
  for(const seed of seeds){
   for(let i=0;i<players;i++){
    // Key by player as well as seed so a larger checkpoint extends the same history.
    const r=rng(seed^Math.imul(i+1,0x45d9f3b)),t=rng(seed^Math.imul(i+1,0x9e3779b9)^0x5f356495);
    const truth=world==="neutral"?{pick:1,tip:1}:[{pick:.8,tip:1.2},{pick:1.2,tip:.8},{pick:1,tip:1}][i%3],fixed=empty(),adaptive=empty();
    for(let j=0;j<n;j++){
     const p=train[Math.floor(r()*train.length)],y=draw(r,worker.individualContactOdds(p,truth));
     record(fixed,p,y);record(adaptive,worker.individualContactOdds(p,snap(adaptive)),y);
    }
    const skills={baseline:{pick:1,tip:1},fixedExpectation:snap(fixed),adaptiveExpectation:snap(adaptive),guarded:guarded(fixed)};
    const frozen=JSON.stringify([fixed,adaptive,skills]);
    for(const [k,s] of Object.entries(skills)){const a=accum[k];a.mae+=(Math.abs(s.pick-truth.pick)+Math.abs(s.tip-truth.tip))/2;a.players++;if(s.pick<=.80000001||s.pick>=1.19999999||s.tip<=.80000001||s.tip>=1.19999999)a.capped++;}
    for(let j=0;j<holdout;j++){
     const p=test[Math.floor(t()*test.length)],y=draw(t,worker.individualContactOdds(p,truth));cases++;
     for(const [k,s] of Object.entries(skills)){const a=accum[k],v=score(worker.individualContactOdds(p,s),y);a.brier+=v.brier;a.log+=v.log;a.n++;}
    }
    if(frozen!==JSON.stringify([fixed,adaptive,skills]))throw Error("Holdout mutated policy");
   }
  }
  reports.push({world,opportunitiesPerPlayer:n,heldOutEvents:cases,arms:Object.fromEntries(Object.entries(accum).map(([k,a])=>[k,{brier:a.brier/a.n,logLoss:a.log/a.n,skillMAE:a.mae/a.players,capRate:a.capped/a.players}]))});
 }
 return {seeds,players,checkpoints,holdout,reports,deploy:false,scope:"Independent synthetic contact outcomes conditioned on actual worker opportunity odds; fixed latent skill injected, not observed NFL data or longitudinal game self-play. Frozen holdout."};
}
module.exports={collect,longitudinal};
if(require.main===module){const fs=require('node:fs'),path=require('node:path'),root=path.join(__dirname,'..'),worker=require('../engine/simulation-worker.js'),source=fs.readFileSync(path.join(root,'index.html'),'utf8'),lab=require('./diverse_physics_lab.cjs').createDiverseLab(source,worker,require('./physics_self_play.cjs').createLab);const prior=process.argv[2]?require(path.resolve(process.argv[2])):null,train=collect(lab,worker,prior,99186,24),test=collect(lab,worker,prior,99187,24);console.log(JSON.stringify({training:{...train,pool:train.pool.length},testing:{...test,pool:test.pool.length},...longitudinal(worker,train.pool,test.pool,[99188,99189,99190,99191,99192,99193,99194,99195])},null,2));}
