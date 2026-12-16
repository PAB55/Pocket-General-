'use strict';
// Frozen, paired evaluation of actual checkpoint-trained policies. No learning during holdouts.
function evaluate(source,worker,trainer,pin,config,trainDrives,holdouts){
 const clone=x=>JSON.parse(JSON.stringify(x)),int=(x,a,b)=>Number.isSafeInteger(x)&&x>=a&&x<=b;
 if(!int(trainDrives,32,trainer.totalJobs(config))||trainDrives%32!==0||!int(holdouts,2,32)||holdouts%2!==0)throw Error('Invalid audit parameters');
 const initial=trainer.create(source,pin,config);let trained=initial;
 while(trained.cursor<trainDrives)trained=trainer.advance(source,worker,pin,trained,Math.min(32,trainDrives-trained.cursor));
 const snapshot=JSON.stringify(trained),lines=source.split('\n'),get=n=>{const i=lines.findIndex(l=>l.startsWith('function '+n+'('));if(i<0)throw Error(n);return lines[i].endsWith('}')?lines[i]:lines.slice(i,lines.findIndex((l,j)=>j>i&&l==='}')+1).join('\n');};
 const names=['intelligenceKey','playerArchetypeCatalog','positionMatchupFit','cognitiveRating','positionalPolicySnapshot','rosterReceiver','opponentDefensiveTraits','opponentPhysicsInput','validOpponentPhysics','validCPUOffenseEvidence','deepCount','manScheme'];
 const api=new Function("const cl=(x,a,b)=>Math.max(a,Math.min(b,x)),opponent=c=>c.opp,opponentIdentity=()=>({runRate:.43,neutralPace:33}),snapCalibration=null;"+names.map(get).join('\n')+';return {'+names.join(',')+'}')();
 const players=l=>Object.values(l.clubs).flatMap(c=>c.roster),without=(l,qb,pos)=>{const out=clone(l);for(const p of players(out)){if(qb)delete p.matchupMemory;if(pos)delete p.positionMatchups;}return out;};
 const arms={cold:initial.league,general:without(trained.league,true,true),qbMatchup:without(trained.league,false,true),positionMatchup:without(trained.league,true,false),full:trained.league};
 const frozen=JSON.stringify(arms),eligible={},learned={};
 for(const p of players(trained.league)){
  const memory=p.pos==='QB'?p.matchupMemory:p.positionMatchups,min=p.pos==='QB'?12:16;
  const buckets=Object.values(memory?.teams||{}).flatMap(t=>Object.values(t)).flatMap(t=>Object.values(t));
  eligible[p.pos]=(eligible[p.pos]||0)+buckets.filter(r=>r.n>=min).length;
  learned[p.pos]=(learned[p.pos]||0)+Number(buckets.length>0);
 }
 const seen=new Set();for(let i=0;i<trainDrives;i++){const j=trainer.nextJob({...initial,cursor:i});seen.add(j.off+':'+j.def);}
 const pairs=Array.from({length:32},(_,cursor)=>trainer.nextJob({...initial,cursor})),teams=Object.keys(initial.league.clubs),seedBase=config.seed+trainer.totalJobs(config)+1000000;
 const metrics=()=>({drives:0,snaps:0,passCalls:0,completions:0,sacks:0,interceptions:0,yards:0,points:0,defensivePoints:0,changedFootballVsGeneral:0,changedInputsVsGeneral:0});
 const cohorts={seen:{},unseen:{}};for(const c of Object.values(cohorts))for(const k of Object.keys(arms))c[k]=metrics();
 const receipts=[],unseenUsed=new Set();
 for(let i=0;i<holdouts;i++){
  const k=Math.floor(i/2),j=pairs[(k*5)%pairs.length],off=j.off,matched=i%2===0,ordered=teams.slice((k*7+3)%teams.length).concat(teams.slice(0,(k*7+3)%teams.length)),def=matched?j.def:ordered.find(t=>t!==off&&!seen.has(off+':'+t)&&!unseenUsed.has(t))??ordered.find(t=>t!==off&&!seen.has(off+':'+t));
  if(!matched)unseenUsed.add(def);
  if(!def||seen.has(off+':'+def)!==matched)throw Error('No disjoint unseen matchup available');
  const seed=seedBase+k,spot=[15,25,45,70][k%4],group=matched?'seen':'unseen',inputs={},outputs={};
  for(const [key,league] of Object.entries(arms)){
   const club=league.clubs[def],c={year:config.startYear+config.seasons,week:1,team:def,opp:off,roster:club.roster,depth:club.depth,cpuLeague:league,quarter:1,seconds:900};
   const input={...api.opponentPhysicsInput(c,spot,seed,config.budget,true),cpuOptionRoutes:true},before=JSON.stringify(input),r=worker.simulateOpponentDrive(input);
   if(JSON.stringify(input)!==before||!api.validOpponentPhysics(r,input))throw Error('Invalid frozen holdout receipt');
   // Raw memory differences are not counted as effective input changes unless an effective rating/policy changes.
   const compact={...input,qb:{...input.qb}};delete compact.qb.matchupContexts;
   inputs[key]=JSON.stringify(compact);outputs[key]=JSON.stringify(r.playLog);
   const t=cohorts[group][key];t.drives++;t.snaps+=r.snaps;t.points+=r.points;t.defensivePoints+=r.defensivePoints;
   for(const l of r.playLog){t.yards+=l.gain;t.passCalls+=Number(['quick','balanced','vertical','hold','late'].includes(l.call));t.completions+=Number(l.result==='COMPLETE');t.sacks+=Number(l.result==='SACK');t.interceptions+=Number(l.result==='INTERCEPTION');}
  }
  const changes={};for(const key of Object.keys(arms)){const change=outputs[key]!==outputs.general,changedInput=inputs[key]!==inputs.general;cohorts[group][key].changedFootballVsGeneral+=Number(change);cohorts[group][key].changedInputsVsGeneral+=Number(changedInput);changes[key]=change;}
  if(!matched&&['qbMatchup','positionMatchup','full'].some(k=>changes[k]||inputs[k]!==inputs.general))throw Error('Unseen matchup leaked memory');
  receipts.push({off,def,seed,spot,group,changes});
 }
 if(JSON.stringify(trained)!==snapshot||JSON.stringify(arms)!==frozen)throw Error('Evaluation mutated frozen policies');
 return {training:trained.totals,trainDrives,holdouts,eligibleMatchupBuckets:eligible,playersWithMemory:learned,cohorts,receipts,scope:'Synthetic checkpoint-trained rosters, same-seed physical holdouts, separate cold/general/QB matchup/non-QB matchup/full arms. Matched/unseen cohorts use the same offensive clubs, field positions and seeds with varied defensive opponents. Effective-input comparison excludes raw QB matchup contexts; this can miss active QB memory changes that do not alter a realized call. No evaluation-time learning, no efficacy or calibration claim.',deploy:false};
}
module.exports={evaluate};
if(require.main===module){const fs=require('node:fs'),path=require('node:path'),source=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8'),worker=require('../engine/simulation-worker.js'),trainer=require('./league_training_checkpoint.cjs');console.log(JSON.stringify(evaluate(source,worker,trainer,'longitudinal-audit-v1',{seed:190001,rounds:1,repetitions:16,seasons:1,startYear:1,budget:90},Number(process.argv[2]||256),Number(process.argv[3]||16)),null,2));}
