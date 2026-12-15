'use strict';
// Paired shadow-only coverage ablations. Offense may adapt its reads to the coverage.
const fs=require('node:fs'),path=require('node:path');
const DEF=['Cover 1','Cover 2','Cover 3','Cover 4','Cover 0 blitz','Cover 2 Man'],STYLES=['quick','balanced','vertical','patient','late'],MODELS=['leverage-v1','flat-v1','intercept-v1'];
function summarize(rows){const p=rows.filter(x=>Number.isFinite(x.intendedAir)),c=p.filter(x=>x.result==='COMPLETE'),avg=a=>a.length?a.reduce((s,x)=>s+x,0)/a.length:null;return {n:rows.length,attempts:p.length,completions:c.length,completion:avg(p.map(x=>Number(x.result==='COMPLETE'))),interception:avg(p.map(x=>Number(x.result==='INTERCEPTION'))),sack:avg(rows.map(x=>Number(x.result==='SACK'))),air:avg(p.map(x=>x.intendedAir)),gain:avg(c.map(x=>x.gain)),catchSeparation:avg(c.map(x=>x.separation)),unreactedTargetSeparation:avg(p.map(x=>x.targetSeparation)),epa:avg(rows.map(x=>x.epa))};}
function audit(lab,worker,seed=84201,n=90){
 if(!Number.isSafeInteger(seed)||!Number.isInteger(n)||n<30||n>1200||n%30)throw Error('Use complete 30-scenario blocks');
 const arms=[null,...MODELS],rows=Object.fromEntries(arms.map(m=>[m,[]])),groups=Object.fromEntries(DEF.map(d=>[d,Object.fromEntries(arms.map(m=>[m,[]]))]));let invariantChecks=0;
 for(let i=0;i<n;i++){
  const q=lab.scenario('coverage-ablation:'+seed+':'+i,true),d=DEF[i%6],v=lab.input(q,d),policy=STYLES[Math.floor(i/6)%5],timing={processing:q.qbRating[1],recognition:q.qbRating[0]},job={kind:'agent-snap',policy,timing,diagnostics:true,readModel:'arrival-v1'};
  let baseline=null;
  for(const m of arms){const e=worker.calculateSimulation(v,m?{...job,coverageModel:m}:job);if(!m)baseline=e;
   if(!Number.isFinite(e.epa)||e.contactTime!==baseline.contactTime)throw Error('Pocket physics changed');
   if(m==='intercept-v1'&&(e.target!==baseline.target||e.release!==baseline.release||e.intendedAir!==baseline.intendedAir))throw Error('Post-release treatment changed pre-release choice');
   if(e.result==='COMPLETE'&&e.completedAir+e.yac!==e.gain)throw Error('Yardage mismatch');
   rows[m].push(e);groups[d][m].push(e);invariantChecks++;
  }
 }
 const baseline=summarize(rows[null]),models=Object.fromEntries(MODELS.map(m=>{const candidate=summarize(rows[m]),diff=rows[m].map((e,i)=>rows[null][i].epa-e.epa),delta=diff.reduce((s,x)=>s+x,0)/n,se=Math.sqrt(diff.reduce((s,x)=>s+(x-delta)**2,0)/(n-1)/n);return [m,{candidate,defensiveEPA:{delta,lower95:delta-1.96*se,upper95:delta+1.96*se},checks:{epaImproved:delta>0,catchSeparationReduced:candidate.catchSeparation<baseline.catchSeparation,positiveLowerBound:delta-1.96*se>0},deploy:false}]}));
 return {schema:1,scope:'Paired equal synthetic coverage/style mixture; no real tracking validation; unreacted target separation is a forecast proxy, not NFL NGS target separation',seed,n,physicalEvaluations:n*arms.length,invariantChecks,baseline,models,byCoverage:Object.fromEntries(DEF.map(d=>[d,Object.fromEntries(arms.map(m=>[m||'baseline',summarize(groups[d][m])]))])),deploy:false};
}
module.exports={audit,summarize};
if(require.main===module){const root=path.join(__dirname,'..'),source=fs.readFileSync(path.join(root,'index.html'),'utf8'),worker=require('../engine/simulation-worker.js'),lab=require('./diverse_physics_lab.cjs').createDiverseLab(source,worker,require('./physics_self_play.cjs').createLab);console.log(JSON.stringify(audit(lab,worker,Number(process.argv[2]||84201),Number(process.argv[3]||90)),null,2));}
