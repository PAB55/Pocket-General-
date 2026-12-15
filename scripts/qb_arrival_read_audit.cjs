'use strict';
// Paired shadow evaluation; no historical outcome or target is supplied to the policy.
const fs=require('node:fs'),path=require('node:path');
const DEF=['Cover 1','Cover 2','Cover 3','Cover 4','Cover 0 blitz','Cover 2 Man'],STYLES=['quick','balanced','vertical','patient','late'];
function summarize(rows){
 const p=rows.filter(x=>Number.isFinite(x.intendedAir)),c=p.filter(x=>x.result==='COMPLETE'),avg=a=>a.length?a.reduce((s,x)=>s+x,0)/a.length:null;
 return {n:rows.length,attempts:p.length,completions:c.length,sack:avg(rows.map(x=>Number(x.result==='SACK'))),completion:avg(p.map(x=>Number(x.result==='COMPLETE'))),interception:avg(p.map(x=>Number(x.result==='INTERCEPTION'))),air:avg(p.map(x=>x.intendedAir)),completedAir:avg(c.map(x=>x.completedAir)),yac:avg(c.map(x=>x.yac)),gain:avg(c.map(x=>x.gain)),catchSeparation:avg(c.map(x=>x.separation)),release:avg(p.map(x=>x.release)),epa:avg(rows.map(x=>x.epa)),dead:rows.filter(x=>x.result==='PLAY DEAD').length};
}
function audit(lab,worker,reference,seed=76112,n=90){
 if(!Number.isSafeInteger(seed)||!Number.isInteger(n)||n<30||n>1200||n%30!==0)throw Error('Use complete 30-scenario blocks');
 const arms=[[],[]],groups={},deltas=[];let checks=0;
 for(let i=0;i<n;i++){
  const q=lab.scenario('arrival-pilot:'+seed+':'+i,true),v=lab.input(q,DEF[i%6]),policy=STYLES[Math.floor(i/6)%5],timing={processing:q.qbRating[1],recognition:q.qbRating[0]},job={kind:'agent-snap',policy,timing,diagnostics:true},a=worker.calculateSimulation(v,job),b=worker.calculateSimulation(v,{...job,readModel:'arrival-v1'});
  for(const x of [a,b]){if(!Number.isFinite(x.epa)||!Number.isFinite(x.gain)||x.result==='COMPLETE'&&(!Number.isFinite(x.completedAir)||!Number.isFinite(x.yac)||Math.abs(x.completedAir+x.yac-x.gain)>1e-9))throw Error('Pass yardage accounting');if(x.result==='SACK'&&x.intendedAir!==null)throw Error('Sack counted as attempt');checks++;}
  if(a.contactTime!==b.contactTime)throw Error('Unpaired pocket physics');
  arms[0].push(a);arms[1].push(b);(groups[policy]??=[[],[]])[0].push(a);groups[policy][1].push(b);deltas.push(b.epa-a.epa);
 }
 const [baseline,candidate]=arms.map(summarize),delta=deltas.reduce((s,x)=>s+x,0)/n,se=Math.sqrt(deltas.reduce((s,x)=>s+(x-delta)**2,0)/(n-1)/n),closer=k=>Math.abs(candidate[k]-reference[k])<Math.abs(baseline[k]-reference[k]);
 return {schema:1,scope:'Equal synthetic style and coverage mixture, not NFL representative; catch-only separation is not comparable to NGS target separation; no real tracking validation',seed,n,physicalEvaluations:2*n,accountingChecks:checks,reference,baseline,candidate,groups:Object.fromEntries(Object.entries(groups).map(([k,v])=>[k,v.map(summarize)])),pairedEPA:{delta,lower95:delta-1.96*se,upper95:delta+1.96*se},checks:{airCloser:closer('air'),completedAirCloser:closer('completedAir'),gainCloser:closer('gain'),yacCloser:closer('yac'),completionCloser:closer('completion'),sackCloser:closer('sack')},deploy:false};
}
module.exports={audit,summarize};
if(require.main===module){
 const root=path.join(__dirname,'..'),source=fs.readFileSync(path.join(root,'index.html'),'utf8'),worker=require('../engine/simulation-worker.js'),lab=require('./diverse_physics_lab.cjs').createDiverseLab(source,worker,require('./physics_self_play.cjs').createLab),ngs=JSON.parse(fs.readFileSync(path.join(root,'data/benchmarks/ngs-reference-2026.json'),'utf8')),l=JSON.parse(fs.readFileSync(path.join(root,'data/calibration/2026.json'),'utf8')).league;
 const reference={air:ngs.passing.intendedAirYards.mean,completedAir:ngs.passing.completedAirYards.mean,yac:ngs.receiving.yac.mean,gain:l.complete_gain,completion:l.completion,sack:l.sack,interception:l.interception,release:ngs.passing.timeToThrow.mean};
 console.log(JSON.stringify(audit(lab,worker,reference,Number(process.argv[2]||76112),Number(process.argv[3]||90)),null,2));
}
