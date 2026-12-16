'use strict';
// Paired, frozen-policy holdouts isolate matchup memory from general practice development.
// Synthetic rosters and physical receipts only; this is not a release or calibration gate.
function audit(source,worker,seed=99850,train=48,holdout=12){
 if(!Number.isSafeInteger(seed)||seed<1||seed>100000000||!Number.isInteger(train)||train<4||train>500||!Number.isInteger(holdout)||holdout<2||holdout>100)throw Error('Invalid audit parameters');
 const lines=source.split('\n'),get=n=>{const i=lines.findIndex(l=>l.startsWith('function '+n+'('));if(i<0)throw Error(n);return lines[i].endsWith('}')?lines[i]:lines.slice(i,lines.findIndex((l,j)=>j>i&&l==='}')+1).join('\n');};
 const names=['intelligenceKey','playerArchetypeCatalog','positionMatchupFit','cognitiveRating','positionalPolicySnapshot','rosterReceiver','opponentDefensiveTraits','opponentPhysicsInput','validOpponentPhysics','observePositionAssignment','observeDecisionAgent','applyOpponentAgentEvidence','developPositionIntelligence','earnDefense','deepCount','manScheme'];
 const api=new Function("const cl=(x,a,b)=>Math.max(a,Math.min(b,x)),opponent=c=>c.opp,opponentIdentity=()=>({runRate:.43,neutralPace:33}),snapCalibration=null;"+names.map(get).join('\n')+';return {'+names.join(',')+'}')();
 const clone=x=>JSON.parse(JSON.stringify(x)),player=(pos,id)=>({id,pos,name:id,attrs:{[api.intelligenceKey(pos)]:75,accuracy:75,arm:75,mobility:75,route:75,hands:75,speed:75,block:75,rush:75,defense:75},potential:90,xp:0,stats:{snaps:0}});
 const make=(positions,team)=>positions.map((p,i)=>player(p,team+':'+p+':'+i));
 const def=make(['EDGE','DT','DT','EDGE','LB','LB','LB','CB','CB','S','S'],'BUF'),teams=['KC','MIA'],clubs=Object.fromEntries(teams.map(t=>{const roster=make(['QB','WR','WR','WR','TE','RB','LT','LG','C','RG','RT'],t);return [t,{roster,depth:roster.map(p=>p.id)}];}));
 const state={year:1,week:1,team:'BUF',opp:'KC',roster:def,depth:def.map(p=>p.id),cpuLeague:{clubs},quarter:1,seconds:900};
 function reset(c){for(const p of c.roster)p.fatigue=0;}
 function run(c,team,key,slot){c.opp=team;const spot=[15,25,45,70][slot%4],input=api.opponentPhysicsInput(c,spot,key,120),before=JSON.stringify(input),out=worker.simulateOpponentDrive(input);
  if(!api.validOpponentPhysics(out,input)||JSON.stringify(input)!==before)throw Error('Invalid/mutated physical receipt '+key);
  return out;
 }
 const trainStats={drives:0,qbEvidence:0,defensiveEvidence:0};
 for(let i=0;i<train;i++)for(let t=0;t<teams.length;t++){const team=teams[t],out=run(state,team,seed+2*i+t,i);api.earnDefense(state,{clockDetail:{opponentSnaps:out.snaps,opponentSource:'physics',qbAgentEvidence:out.qbAgentEvidence,playerRoleEvidence:out.playerRoleEvidence}});reset(state);trainStats.drives++;trainStats.qbEvidence+=out.qbAgentEvidence.length;trainStats.defensiveEvidence+=out.playerRoleEvidence.length;}
 const eligible=(memory,min)=>Object.values(memory?.teams||{}).flatMap(t=>Object.values(t)).flatMap(c=>Object.values(c)).filter(v=>v.n>=min).length;
 trainStats.eligibleQBBuckets=Object.fromEntries(teams.map(t=>[t,eligible(clubs[t].roster[0].matchupMemory,12)]));
 trainStats.eligibleDefensiveBuckets=Object.fromEntries(def.map(p=>[p.id,eligible(p.positionMatchups,16)]));
 const frozen=JSON.stringify(state),arms=['neither','qbOnly','defenseOnly','both'],stats=Object.fromEntries(arms.map(a=>[a,[]]));
 for(let i=0;i<holdout;i++)for(let t=0;t<teams.length;t++)for(const a of arms){const c=clone(state),team=teams[t];if(a==='neither'||a==='defenseOnly')for(const club of Object.values(c.cpuLeague.clubs))for(const p of club.roster)delete p.matchupMemory;if(a==='neither'||a==='qbOnly')for(const p of c.roster)delete p.positionMatchups;
  const key=seed+1000000+2*i+t,out=run(c,team,key,i);stats[a].push({team,key,points:out.points,defensivePoints:out.defensivePoints,snaps:out.snaps,gain:out.playLog.reduce((s,p)=>s+p.gain,0),actions:out.qbAgentEvidence.map(e=>e.action),receipt:JSON.stringify(out)});
 }
 if(JSON.stringify(state)!==frozen)throw Error('Holdout mutated trained state');
 const mean=a=>a.reduce((s,x)=>s+x,0)/a.length,summary=a=>({drives:a.length,pointsPerDrive:mean(a.map(x=>x.points)),defensivePointsPerDrive:mean(a.map(x=>x.defensivePoints)),netGainPerDrive:mean(a.map(x=>x.gain)),snapsPerDrive:mean(a.map(x=>x.snaps)),changedReceipts:a.filter((x,i)=>x.receipt!==stats.neither[i].receipt).length});
 return {seed,trainPerOpponent:train,holdoutPerOpponent:holdout,trainStats,arms:Object.fromEntries(arms.map(a=>[a,summary(stats[a])])),scope:'Actual physical worker and franchise receipt ingestion; synthetic fixed rosters, disjoint paired holdout seeds; general learning frozen across arms. Only QB and user defensive matchup learning evaluated. No empirical NFL calibration, no causal claim from small sample.',deploy:false};
}
module.exports={audit};
if(require.main===module){const fs=require('node:fs'),path=require('node:path');console.log(JSON.stringify(audit(fs.readFileSync(path.join(__dirname,'../index.html'),'utf8'),require('../engine/simulation-worker.js'),Number(process.argv[2]||99850),Number(process.argv[3]||48),Number(process.argv[4]||12)),null,2));}
