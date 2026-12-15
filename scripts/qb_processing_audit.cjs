'use strict';
// Reproducible paired processing experiment. Ratings are synthetic proxies, not measured cognition.
const fs=require('node:fs'),path=require('node:path');
const DEF=['Cover 1','Cover 2','Cover 3','Cover 4','Cover 0 blitz','Cover 2 Man'],STYLES=['quick','balanced','vertical','patient','late'];
function summarize(rows){const p=rows.filter(x=>['COMPLETE','INCOMPLETE','INTERCEPTION'].includes(x.result)),c=p.filter(x=>x.result==='COMPLETE'),avg=a=>a.length?a.reduce((s,x)=>s+x,0)/a.length:null;return {n:rows.length,attempts:p.length,sack:avg(rows.map(x=>Number(x.result==='SACK'))),completion:avg(p.map(x=>Number(x.result==='COMPLETE'))),interception:avg(p.map(x=>Number(x.result==='INTERCEPTION'))),completeGain:avg(c.map(x=>x.gain)),epa:avg(rows.map(x=>x.epa)),release:avg(p.map(x=>x.release)),dead:rows.filter(x=>x.result==='PLAY DEAD').length};}
function audit(lab,worker,reference,seed=48122,n=120){
 if(!Number.isSafeInteger(seed)||!Number.isInteger(n)||n<30||n>1200||n%30!==0)throw Error('Use complete 30-scenario blocks');
 const arms=[[],[]],groups={},deltas=[];let contactSacks=0,deterministic=0;
 for(let i=0;i<n;i++){
  const q=lab.scenario('processing-pilot:'+seed+':'+i,true),d=DEF[i%6],s=STYLES[Math.floor(i/6)%5],v=lab.input(q,d),timing={processing:q.qbRating[1],recognition:q.qbRating[0]},job={kind:'agent-snap',policy:s,timing};
  const a=worker.calculateSimulation(v,{kind:'agent-snap',policy:s}),b=worker.calculateSimulation(v,job);
  if(!Number.isFinite(a.epa)||!Number.isFinite(b.epa)||a.contactTime!==b.contactTime)throw Error('Invalid paired physics');
  if(b.result==='SACK'){if(!Number.isFinite(b.contactTime)||Math.abs(b.end-b.contactTime)>.001)throw Error('Sack without physical contact');contactSacks++;}
  if(i<6){if(JSON.stringify(b)!==JSON.stringify(worker.calculateSimulation(v,job)))throw Error('Nondeterministic timing');deterministic++;}
  arms[0].push(a);arms[1].push(b);(groups[s]??=[[],[]])[0].push(a);groups[s][1].push(b);deltas.push(b.epa-a.epa);
 }
 const [baseline,candidate]=arms.map(summarize),delta=deltas.reduce((s,x)=>s+x,0)/n,se=Math.sqrt(deltas.reduce((s,x)=>s+(x-delta)**2,0)/(n-1)/n);
 const checks={physicalSacks:contactSacks>0,deterministic:deterministic===6,sackCloser:Math.abs(candidate.sack-reference.sack)<Math.abs(baseline.sack-reference.sack),completionCloser:Math.abs(candidate.completion-reference.completion)<=Math.abs(baseline.completion-reference.completion),gainCloser:Math.abs(candidate.completeGain-reference.complete_gain)<=Math.abs(baseline.completeGain-reference.complete_gain)};
 return {schema:1,scope:'paired synthetic snaps, equal policy and coverage mixture; ratings are synthetic; not league-representative',seed,n,physicalEvaluations:2*n+6,baseline,candidate,reference:{sack:reference.sack,completion:reference.completion,interception:reference.interception,completeGain:reference.complete_gain},groups:Object.fromEntries(Object.entries(groups).map(([k,v])=>[k,v.map(summarize)])),pairedEPA:{delta,lower95:delta-1.96*se,upper95:delta+1.96*se},contactSacks,checks,deploy:false};
}
module.exports={audit,summarize};
if(require.main===module){const root=path.join(__dirname,'..'),source=fs.readFileSync(path.join(root,'index.html'),'utf8'),worker=require('../engine/simulation-worker.js'),lab=require('./diverse_physics_lab.cjs').createDiverseLab(source,worker,require('./physics_self_play.cjs').createLab),reference=JSON.parse(fs.readFileSync(path.join(root,'data/calibration/2026.json'),'utf8')).league;console.log(JSON.stringify(audit(lab,worker,reference,Number(process.argv[2]||48122),Number(process.argv[3]||120)),null,2));}
