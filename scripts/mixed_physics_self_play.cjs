'use strict';
// Independent play-call policies compete through actual pass/run physics. This is not player-level RL.
const fs=require('node:fs'),path=require('node:path');
function createMixedLab(source,worker,createLab){
 const lab=createLab(source,worker),lines=source.split('\n'),get=n=>{const i=lines.findIndex(x=>x.startsWith('function '+n+'('));if(i<0)throw Error(n);return lines[i].endsWith('}')?lines[i]:lines.slice(i,lines.findIndex((x,j)=>j>i&&x==='}')+1).join('\n')};
 const first=lines.findIndex(l=>l.startsWith('const runConcepts=')),last=lines.findIndex((l,i)=>i>first&&l==='};'),{runConcepts,routeFor,hash32,rng}=new Function('const cl=(v,a,b)=>Math.max(a,Math.min(b,v));'+lines.slice(first,last+1).join('\n')+'\n'+['routeFor','hash32','rng'].map(get).join('\n')+';return {runConcepts,routeFor,hash32,rng}')();
 const runs=['INSIDE ZONE','OUTSIDE ZONE','POWER','COUNTER','DUO','TOSS'],passes=['balanced','quick','vertical','patient','late'],offense=passes.concat(runs),defense=['Cover 1','Cover 2','Cover 3','Cover 4','Cover 0 blitz','Cover 2 Man'];
 function play(q,o,d){
  if(passes.includes(o))return {...lab.play(q,o,d),family:'pass'};
  if(!runs.includes(o))throw Error('Unknown offensive call');
  const v=lab.input(q,d),dir=q.mirror||1;v.passStyle='rpo';v.calledRun={name:o,...runConcepts[o],dir};v.mir=1;
  v.s[6]=['slant','quickout','hitch','slant','check'].map((name,i)=>routeFor(name,[-23,-10,8,23,4][i],i===4?-5:i===1||i===2?-1.5:0,i===4?1:i<2?1:-1,q.need,100-q.spot,i));
  const e=worker.calculateSimulation(v,{kind:'agent-run'});if(!Number.isFinite(e.epa)||!Number.isFinite(e.gain))throw Error('Invalid run outcome');return {...e,family:'run'};
 }
 const mean=a=>a.reduce((n,x)=>n+x,0)/Math.max(1,a.length),clip=x=>Math.max(-3,Math.min(3,x));
 function runPrior(q){return q.context==='short'?.60:q.context==='long'?.22:q.context==='redzone'?.48:.43;}
 function baseline(q,random){return random()<runPrior(q)?runs[Math.floor(random()*runs.length)]:passes[Math.floor(random()*passes.length)];}
 function decide(p,ctx,actions,r,train,defaultAction){const row=p[ctx]||{};if(train&&r()<.24)return actions[Math.floor(r()*actions.length)];return actions.map(a=>({a,score:(row[a]?.mean||0)*Math.min(1,(row[a]?.n||0)/18)+(a===defaultAction?.07:0)+r()*.025})).sort((a,b)=>b.score-a.score)[0].a;}
 function familyRate(q,p){const row=p[q.context]||{},value=actions=>Math.max(0,...actions.map(a=>(row[a]?.mean||0)*Math.min(1,(row[a]?.n||0)/24))),delta=Math.max(-.12,Math.min(.12,(value(runs)-value(passes))*.12));return Math.max(.12,Math.min(.72,runPrior(q)+delta));}
 function chooseOffense(q,p,r,train,defaultAction){const family=r()<familyRate(q,p)?runs:passes,prior=family.includes(defaultAction)?defaultAction:family===runs?'INSIDE ZONE':'balanced';return decide(p,q.context,family,r,train,prior);}
 function observe(p,ctx,action,value){const a=(p[ctx]??={})[action]??={n:0,mean:0};a.n++;a.mean+=(clip(value)-a.mean)/Math.min(60,a.n);}
 function metric(rows){const r=rows.filter(e=>e.family==='run'),p=rows.filter(e=>e.family==='pass');return {n:rows.length,epa:mean(rows.map(e=>e.epa)),runRate:r.length/rows.length,rushYPC:mean(r.filter(e=>e.result==='HANDOFF').map(e=>e.gain)),passCompletion:mean(p.map(e=>Number(e.result==='COMPLETE'))),turnover:mean(rows.map(e=>Number(e.result==='INTERCEPTION'))),sack:mean(rows.map(e=>Number(e.result==='SACK'))),failedMesh:r.filter(e=>e.failedMesh).length,conversion:mean(rows.map(e=>Number(e.conversion)))};}
 function compare(a,b,sign){const d=a.map((e,i)=>sign*(b[i].epa-e.epa)),delta=mean(d),se=Math.sqrt(d.reduce((s,x)=>s+(x-delta)**2,0)/Math.max(1,d.length-1)/d.length);return {n:d.length,delta,lower95:delta-1.96*se,upper95:delta+1.96*se};}
 function run(seed=1,train=240,evaluate=200){
  if(!Number.isInteger(seed)||!Number.isInteger(train)||!Number.isInteger(evaluate)||train<1||train>10000||evaluate<1||evaluate>2000)throw Error('Invalid budget');
  const op={},dp={},r=rng(hash32('mixed-policy:'+seed)),counts={run:0,pass:0},outcomes={};
  for(let i=0;i<train;i++){
   const q=lab.scenario('mixed-train:'+seed+':'+i),defaultO=baseline(q,r),o=chooseOffense(q,op,r,true,defaultO),d=decide(dp,q.context,defense,r,true,'Cover 3'),e=play(q,o,d),ref=d==='Cover 3'?e:play(q,o,'Cover 3');
   counts[e.family]++;outcomes[e.result]=(outcomes[e.result]||0)+1;observe(op,q.context,o,e.epa);observe(dp,q.context,d,ref.epa-e.epa);const alternative=defense.filter(x=>x!==d)[i%(defense.length-1)],alt=alternative==='Cover 3'?ref:play(q,o,alternative);observe(dp,q.context,alternative,ref.epa-alt.epa);
  }
  return {...evaluateFrozen({offense:op,defense:dp},seed,evaluate),training:{snaps:train,...counts,outcomes}};
 }
 function evaluateFrozen(policies,seed,evaluate=220){
  if(!Number.isInteger(seed)||!Number.isInteger(evaluate)||evaluate<1||evaluate>2000||!policies?.offense||!policies?.defense)throw Error('Invalid frozen evaluation');
  const {offense:op,defense:dp}=policies;
  const frozen=JSON.stringify([op,dp]),ob=[],ot=[],db=[],dt=[];
  for(let i=0;i<evaluate;i++){const q=lab.scenario('mixed-eval:'+seed+':'+i,true),random=rng(hash32(q.key)),base=baseline(q,random),heldD=defense[Math.floor(random()*defense.length)],trainedO=chooseOffense(q,op,random,false,base),trainedD=decide(dp,q.context,defense,random,false,'Cover 3');
   ob.push(play(q,base,heldD));ot.push(trainedO===base?ob.at(-1):play(q,trainedO,heldD));db.push(play(q,base,'Cover 3'));dt.push(trainedD==='Cover 3'?db.at(-1):play(q,base,trainedD));
  }
  if(frozen!==JSON.stringify([op,dp]))throw Error('Evaluation modified policies');
  const offenseBaseline=metric(ob),offenseTrained=metric(ot),defenseBaseline=metric(db),defenseTrained=metric(dt),offenseComparison=compare(ob,ot,1),defenseComparison=compare(db,dt,-1);
  const off=lab.gate(offenseComparison,offenseBaseline,offenseTrained,'offense'),def=lab.gate(defenseComparison,defenseBaseline,defenseTrained,'defense');
  off.checks.playBalance=offenseTrained.runRate>=.20&&offenseTrained.runRate<=.65;off.checks.mesh=offenseTrained.failedMesh<=offenseBaseline.failedMesh;off.eligible=Object.values(off.checks).every(Boolean);
  return {scope:'mixed synthetic physics; frozen holdout; call-level agents; no automatic deployment',seed,evaluation:{pairedScenarios:evaluate,policyEvaluations:evaluate*4,offenseBaseline,offenseTrained,defenseBaseline,defenseTrained,offenseComparison,defenseComparison},promotion:{offense:off,defense:def},policies:{offense:op,defense:dp}};
 }
 function compareFrozen(champion,candidate,seed,evaluate=300){
  if(!Number.isInteger(seed)||!Number.isInteger(evaluate)||evaluate<1||evaluate>2000)throw Error('Invalid comparison budget');
  const frozen=JSON.stringify([champion,candidate]),oldO=[],newO=[],oldD=[],newD=[];
  for(let i=0;i<evaluate;i++){
   const q=lab.scenario('champion-challenge:'+seed+':'+i,true),random=rng(hash32(q.key)),base=baseline(q,random),heldD=defense[Math.floor(random()*defense.length)],choiceSeed=hash32(q.key+':common-choice'),o0=chooseOffense(q,champion.offense,rng(choiceSeed),false,base),o1=chooseOffense(q,candidate.offense,rng(choiceSeed),false,base),d0=decide(champion.defense,q.context,defense,rng(choiceSeed),false,'Cover 3'),d1=decide(candidate.defense,q.context,defense,rng(choiceSeed),false,'Cover 3'),cache=new Map(),get=(o,d)=>{const k=o+'|'+d;if(!cache.has(k))cache.set(k,play(q,o,d));return cache.get(k);};
   oldO.push(get(o0,heldD));newO.push(get(o1,heldD));oldD.push(get(base,d0));newD.push(get(base,d1));
  }
  if(frozen!==JSON.stringify([champion,candidate]))throw Error('Comparison mutated policies');
  const ob=metric(oldO),ot=metric(newO),db=metric(oldD),dt=metric(newD),oc=compare(oldO,newO,1),dc=compare(oldD,newD,-1),off=lab.gate(oc,ob,ot,'offense'),def=lab.gate(dc,db,dt,'defense');
  off.checks.playBalance=ot.runRate>=.20&&ot.runRate<=.65;off.checks.mesh=ot.failedMesh<=ob.failedMesh;off.eligible=Object.values(off.checks).every(Boolean);
  return {seed,evaluate,offense:{champion:ob,candidate:ot,comparison:oc,gate:off},defense:{champion:db,candidate:dt,comparison:dc,gate:def},deploy:false};
 }
 return {run,play,scenario:lab.scenario,familyRate,evaluateFrozen,compareFrozen};
}
module.exports={createMixedLab};
if(require.main===module){const root=path.join(__dirname,'..');console.log(JSON.stringify(createMixedLab(fs.readFileSync(path.join(root,'index.html'),'utf8'),require('../engine/simulation-worker.js'),require('./physics_self_play.cjs').createLab).run(Number(process.argv[2]||1),Number(process.argv[3]||240),Number(process.argv[4]||200)),null,2));}
