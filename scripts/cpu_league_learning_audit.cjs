'use strict';
// Offline league training smoke/holdout. Uses the physical worker; never touches a saved franchise or standings.
// Synthetic rosters are deliberately uniform so initial identities cannot leak into policy evaluation.
function audit(source,worker,seed=120032,rounds=1,holdouts=4,budget=60){
 if(!Number.isSafeInteger(seed)||seed<1||seed>100000000||!Number.isInteger(rounds)||rounds<1||rounds>31||!Number.isInteger(holdouts)||holdouts<1||holdouts>32||!Number.isInteger(budget)||budget<30||budget>180)throw Error('Invalid league audit parameters');
 const lines=source.split('\n'),get=n=>{const i=lines.findIndex(l=>l.startsWith('function '+n+'('));if(i<0)throw Error(n);return lines[i].endsWith('}')?lines[i]:lines.slice(i,lines.findIndex((l,j)=>j>i&&l==='}')+1).join('\n');};
 const names=['intelligenceKey','playerArchetypeCatalog','positionMatchupFit','cognitiveRating','positionalPolicySnapshot','rosterReceiver','opponentDefensiveTraits','opponentPhysicsInput','validOpponentPhysics','validCPUOffenseEvidence','applyCPUOffenseEvidence','observePositionalPolicy','observePositionAssignment','observeDecisionAgent','applyOpponentAgentEvidence','developPositionIntelligence','earnDefense','deepCount','manScheme'];
 const api=new Function("const cl=(x,a,b)=>Math.max(a,Math.min(b,x)),opponent=c=>c.opp,opponentIdentity=()=>({runRate:.43,neutralPace:33}),snapCalibration=null;"+names.map(get).join('\n')+';return {'+names.join(',')+'}')();
 const teams='ARI ATL BAL BUF CAR CHI CIN CLE DAL DEN DET GB HOU IND JAX KC LV LAC LAR MIA MIN NE NO NYG NYJ PHI PIT SEA SF TB TEN WAS'.split(' '),positions=['QB','WR','WR','TE','WR','RB','LT','LG','C','RG','RT','EDGE','DT','DT','EDGE','LB','LB','LB','CB','CB','S','S'];
 const player=(team,pos,i)=>({id:team+':'+pos+':'+i,name:team+':'+pos+':'+i,pos,attrs:{[api.intelligenceKey(pos)]:75,accuracy:75,arm:75,mobility:75,route:75,hands:75,speed:75,block:75,rush:75,defense:75},potential:90,xp:0,stats:{snaps:0}});
 const league={clubs:Object.fromEntries(teams.map(team=>{const roster=positions.map((p,i)=>player(team,p,i));return [team,{team,roster,depth:roster.map(p=>p.id)}];}))};
 const clone=x=>JSON.parse(JSON.stringify(x)),initial=JSON.stringify(league),schedule=[],rotation=teams.slice();
 for(let week=1;week<=rounds;week++){const games=[];for(let i=0;i<16;i++)games.push([rotation[i],rotation[31-i]]);schedule.push(games);rotation.splice(1,0,rotation.pop());}
 const seen=new Set(),counts={},clubCounts=Object.fromEntries(teams.map(t=>[t,{drives:0,snaps:0,observations:0}]));let trainingDrives=0,trainingSnaps=0;
 function possession(l,off,def,week,key,spot,learn){
  const club=l.clubs[def],c={year:1,week,team:def,opp:off,roster:club.roster,depth:club.depth,cpuLeague:l,quarter:1,seconds:900},input={...api.opponentPhysicsInput(c,spot,key,budget,true),cpuOptionRoutes:true},before=JSON.stringify(input),p=worker.simulateOpponentDrive(input);
  if(!api.validOpponentPhysics(p,input)||JSON.stringify(input)!==before)throw Error('Invalid or mutated physical receipt '+key);
  if(learn){
   const ledger=off+':'+def+':'+key;if(seen.has(ledger))throw Error('Duplicate training possession');seen.add(ledger);
   const byId=new Map([...l.clubs[off].roster,...l.clubs[def].roster].map(x=>[x.id,x]));
   for(const v of [...p.qbAgentEvidence,...p.playerRoleEvidence,...p.offensiveEvidence]){const player=byId.get(v.playerId);if(!player)throw Error('Unknown player');counts[player.pos]=(counts[player.pos]||0)+1;clubCounts[player.id.split(':')[0]].observations++;}
   api.earnDefense(c,{clockDetail:{opponentSnaps:p.snaps,opponentSource:'physics',qbAgentEvidence:p.qbAgentEvidence,playerRoleEvidence:p.playerRoleEvidence,offensiveEvidence:p.offensiveEvidence}});
   for(const t of [off,def])for(const p of l.clubs[t].roster)p.fatigue=0;
   trainingDrives++;trainingSnaps+=p.snaps;clubCounts[off].drives++;clubCounts[off].snaps+=p.snaps;
  }
  return p;
 }
 for(let i=0;i<schedule.length;i++)for(let j=0;j<schedule[i].length;j++){const [a,b]=schedule[i][j],key=seed+i*32+j*2;possession(league,a,b,i+1,key,25,true);possession(league,b,a,i+1,key+1,25,true);}
 if(trainingDrives!==rounds*32||Object.values(clubCounts).some(c=>c.drives!==rounds))throw Error('Incomplete league coverage');
 const trained=JSON.stringify(league),memoryBuckets=(p,kind,min)=>Object.values(p[kind]?.teams||{}).flatMap(t=>Object.values(t)).flatMap(t=>Object.values(t)).filter(v=>v.n>=min).length,eligible={},observed={};
 for(const c of Object.values(league.clubs))for(const p of c.roster){const k=p.pos==='QB'?'matchupMemory':'positionMatchups',n=memoryBuckets(p,k,p.pos==='QB'?12:16);eligible[p.pos]=(eligible[p.pos]||0)+n;if(p[k])observed[p.pos]=(observed[p.pos]||0)+1;}
 const baseline=clone(league);for(const c of Object.values(baseline.clubs))for(const p of c.roster){delete p.matchupMemory;delete p.positionMatchups;}
 const paired=[];
 for(let i=0;i<holdouts;i++){const off=teams[i],def=teams[31-i],key=seed+1000000+i,spot=[15,25,45,70][i%4],a=possession(baseline,off,def,rounds+1,key,spot,false),b=possession(league,off,def,rounds+1,key,spot,false);paired.push({off,def,seed:key,baselinePoints:a.points,learnedPoints:b.points,baselineSnaps:a.snaps,learnedSnaps:b.snaps,changedFootball:JSON.stringify(a.playLog)!==JSON.stringify(b.playLog)});}
 if(JSON.stringify(league)!==trained)throw Error('Holdout mutated trained league');
 if(initial===trained)throw Error('No training state change');
 return {seed,rounds,budget,clubs:teams.length,trainingDrives,trainingSnaps,observationsByPosition:counts,playersWithMemoryByPosition:observed,eligibleMatchupBuckets:eligible,clubCounts,holdout:{paired:paired.length,changedFootball:paired.filter(p=>p.changedFootball).length,baselinePoints:paired.reduce((s,p)=>s+p.baselinePoints,0),learnedPoints:paired.reduce((s,p)=>s+p.learnedPoints,0),receipts:paired},scope:'Synthetic 32-club physical training and frozen matchup-only paired holdout; one or more short possessions per club, not full games, not a saved franchise, not NFL calibration, not evidence of superior outcomes.',deploy:false};
}
module.exports={audit};
if(require.main===module){const fs=require('node:fs'),path=require('node:path');console.log(JSON.stringify(audit(fs.readFileSync(path.join(__dirname,'../index.html'),'utf8'),require('../engine/simulation-worker.js'),Number(process.argv[2]||120032),Number(process.argv[3]||1),Number(process.argv[4]||4),Number(process.argv[5]||60)),null,2));}
