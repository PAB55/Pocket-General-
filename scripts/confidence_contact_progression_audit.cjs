'use strict';
function verify(api,worker){
 let checks=0;const check=(v,m)=>{if(!v)throw Error(m);checks++};const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);const neutral={pick:1,tip:1},h=api.createContactHistory();
 check(equal(api.confidenceSkill(h),neutral),"cold");check(!api.recordContact(h,{id:"x",pick:.1,tip:.2,outcome:"invalid"}),"outcome");check(!api.recordContact(h,{id:"x",pick:0,tip:.2,outcome:"pick"}),"impossible");check(!api.recordContact(h,{id:"x",pick:.8,tip:.4,outcome:"tip"}),"probabilities");
 const make=(p,t,m)=>{const l=api.createContactHistory();for(let i=0;i<p+t+m;i++)api.recordContact(l,{id:String(i),pick:.1,tip:.2,outcome:i<p?"pick":i<p+t?"tip":"miss"});return l;};
 const b=make(20,40,140),strong=make(35,35,130),weak=make(5,40,155),s=api.confidenceSkill(strong),l=api.confidenceSkill(weak);
 check(Math.abs(api.confidenceSkill(b).pick-1)<1e-8&&Math.abs(api.confidenceSkill(b).tip-1)<1e-8,"balanced");check(s.pick>1&&l.pick<1,"direction");check([s.pick,s.tip,l.pick,l.tip].every(x=>x>=.8-1e-10&&x<=1.2+1e-10),"bounds");check(!api.recordContact(b,{id:"0",pick:.1,tip:.2,outcome:"pick"}),"duplicate");const frozen=JSON.stringify(strong);check(equal(api.confidenceSkill(JSON.parse(frozen)),s),"save");check(JSON.stringify(strong)===frozen,"immutable");check(equal(api.confidenceSkill({schema:1,rows:[...strong.rows,strong.rows[0]]}),neutral),"corrupt duplicate");check(worker.individualContactOdds({pick:0,tip:.2},s).pick===0,"no invented interception");return checks;
}
function evaluate(api,worker,train,test,seeds,players=12,holdout=400){
 const rng=seed=>{let x=seed>>>0||1;return()=>{x^=x<<13;x^=x>>>17;x^=x<<5;return(x>>>0)/4294967296}};
 const draw=(r,p)=>{const u=r();return u<p.pick?"pick":u<p.pick+p.tip?"tip":"miss";};
 const reports=[];
 for(const world of ["neutral","mixed","moderate"])for(const n of [50,200,800]){
  const arms=["baseline","legacy","confidence"],sum=Object.fromEntries(arms.map(k=>[k,{brier:0,log:0,mae:0,cap:0,players:0,events:0}]));let count=0;
  for(const seed of seeds)for(let i=0;i<players;i++){
   const r=rng((seed^Math.imul(i+1,0x45d9f3b))>>>0),t=rng((seed^Math.imul(i+1,0x9e3779b9)^0x5f356495)>>>0),amp=world==="mixed"?.2:world==="moderate"?.1:0,sign=i%3-1,truth={pick:1+sign*amp,tip:1-sign*amp},history=api.createContactHistory(),ledger={schema:1,roles:{coverage:{opportunities:0,picks:0,tips:0,misses:0,expectedPicks:0,expectedTips:0}}},v=ledger.roles.coverage;
   for(let j=0;j<n;j++){const p=train[Math.floor(r()*train.length)],outcome=draw(r,worker.individualContactOdds(p,truth));if(!api.recordContact(history,{id:String(j),...p,outcome}))throw Error("Training evidence");v.opportunities++;v[outcome==="pick"?"picks":outcome==="tip"?"tips":"misses"]++;v.expectedPicks+=p.pick;v.expectedTips+=p.tip;}
   const skill={baseline:{pick:1,tip:1},legacy:worker.contactSkillSnapshot(ledger,"coverage"),confidence:api.confidenceSkill(history)},frozen=JSON.stringify(history);
   for(const k of arms){const a=sum[k],s=skill[k];a.players++;a.mae+=(Math.abs(s.pick-truth.pick)+Math.abs(s.tip-truth.tip))/2;a.cap+=Number([s.pick,s.tip].some(x=>x<=.80000001||x>=1.19999999));}
   for(let j=0;j<holdout;j++){const p=test[Math.floor(t()*test.length)],y=draw(t,worker.individualContactOdds(p,truth));count++;for(const k of arms){const a=sum[k],o=worker.individualContactOdds(p,skill[k]),q=[o.pick,o.tip,Math.max(0,1-o.pick-o.tip)],idx=["pick","tip","miss"].indexOf(y);a.brier+=q.reduce((s,x,j)=>s+(x-Number(j===idx))**2,0);a.log-=Math.log(Math.max(1e-12,q[idx]));a.events++;}}
   if(JSON.stringify(history)!==frozen)throw Error("Holdout changed history");
  }
  reports.push({world,opportunities:n,heldoutEvents:count,arms:Object.fromEntries(arms.map(k=>{const a=sum[k];return [k,{brier:a.brier/a.events,logLoss:a.log/a.events,skillMAE:a.mae/a.players,capRate:a.cap/a.players}]}))});
 }
 return {seeds,players,holdout,reports,deploy:false,scope:"Synthetic stationary latent abilities, disjoint physics seed pools and outcome seed streams; shared evaluations across models and checkpoints. No NFL or full-game learning validation."};
}
module.exports={verify,evaluate};
if(require.main===module){const fs=require('node:fs'),path=require('node:path'),root=path.join(__dirname,'..'),worker=require('../engine/simulation-worker.js'),api=require('../engine/contact-progression.js'),source=fs.readFileSync(path.join(root,'index.html'),'utf8'),lab=require('./diverse_physics_lab.cjs').createDiverseLab(source,worker,require('./physics_self_play.cjs').createLab),collect=require('./longitudinal_contact_learning_audit.cjs').collect,train=collect(lab,worker,null,99201,24),test=collect(lab,worker,null,99202,24);console.log(JSON.stringify({checks:verify(api,worker),train:train.pool.length,test:test.pool.length,...evaluate(api,worker,train.pool,test.pool,[99203,99204,99205,99206,99207,99208])},null,2));}
