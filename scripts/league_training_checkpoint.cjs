'use strict';
// Offline, resumable physical training. No live game results, XP or standings are written.
const TEAMS='ARI ATL BAL BUF CAR CHI CIN CLE DAL DEN DET GB HOU IND JAX KC LV LAC LAR MIA MIN NE NO NYG NYJ PHI PIT SEA SF TB TEN WAS'.split(' ');
const POSITIONS=['QB','WR','WR','TE','WR','RB','LT','LG','C','RG','RT','EDGE','DT','DT','EDGE','LB','LB','LB','CB','CB','S','S'];
const copy=x=>JSON.parse(JSON.stringify(x)),integer=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
function productionAPI(source){
 const lines=source.split('\n'),get=n=>{const i=lines.findIndex(l=>l.startsWith('function '+n+'('));if(i<0)throw Error(n);return lines[i].endsWith('}')?lines[i]:lines.slice(i,lines.findIndex((l,j)=>j>i&&l==='}')+1).join('\n');};
 const names=['intelligenceKey','playerArchetypeCatalog','positionMatchupFit','cognitiveRating','positionalPolicySnapshot','rosterReceiver','opponentDefensiveTraits','opponentPhysicsInput','validOpponentPhysics','validCPUOffenseEvidence','applyCPUOffenseEvidence','observePositionalPolicy','observePositionAssignment','observeDecisionAgent','applyOpponentAgentEvidence','developPositionIntelligence','deepCount','manScheme'];
 return new Function("const cl=(x,a,b)=>Math.max(a,Math.min(b,x)),opponent=c=>c.opp,opponentIdentity=()=>({runRate:.43,neutralPace:33}),snapCalibration=null;"+names.map(get).join('\n')+';return {'+names.join(',')+'}')();
}
function validateLeague(league){
 if(!league?.clubs||Object.keys(league.clubs).length!==32)throw Error('Expected 32 clubs');
 const ids=new Set();
 for(const team of TEAMS){const c=league.clubs[team];if(c?.team!==team||!Array.isArray(c.roster)||!Array.isArray(c.depth)||new Set(c.depth).size!==c.depth.length)throw Error('Invalid club '+team);
  const rosterIds=new Set();for(const p of c.roster){if(typeof p.id!=='string'||!p.id||ids.has(p.id)||!POSITIONS.includes(p.pos)||!p.attrs||!Number.isFinite(p.potential))throw Error('Invalid player '+team);ids.add(p.id);rosterIds.add(p.id);}
  if(c.depth.some(id=>!rosterIds.has(id))||!c.roster.some(p=>p.pos==='QB'&&c.depth.includes(p.id)&&!p.injury?.weeks))throw Error('Invalid active depth '+team);
 }
}
function validConfig(c){
 return c&&integer(c.seed,1,100000000)&&integer(c.rounds,1,31)&&integer(c.repetitions,1,16)&&integer(c.seasons,1,50)&&integer(c.startYear,1,10000)&&integer(c.budget,30,180)&&(c.defensiveLearning===undefined||typeof c.defensiveLearning==='boolean')&&(c.receiverCoordination===undefined||typeof c.receiverCoordination==='boolean');
}
function totalJobs(c){return c.rounds*c.repetitions*c.seasons*32;}
function validate(checkpoint,pin){
 if(!checkpoint||checkpoint.schema!==1||typeof pin!=='string'||!pin||checkpoint.sourcePin!==pin||!validConfig(checkpoint.config)||!integer(checkpoint.cursor,0,totalJobs(checkpoint.config)))throw Error('Invalid or incompatible checkpoint');
 if(!checkpoint.totals||checkpoint.totals.drives!==checkpoint.cursor||!integer(checkpoint.totals.snaps,0,65*checkpoint.cursor)||!integer(checkpoint.totals.observations,0,18*65*checkpoint.cursor))throw Error('Inconsistent checkpoint totals');
 validateLeague(checkpoint.league);
}
function create(source,pin,config,league=null){
 if(!validConfig(config)||typeof pin!=='string'||!pin)throw Error('Invalid training configuration');
 const api=productionAPI(source);
 if(!league){const player=(team,pos,i)=>({id:team+':'+pos+':'+i,name:team+':'+pos+':'+i,pos,attrs:{[api.intelligenceKey(pos)]:75,accuracy:75,arm:75,mobility:75,route:75,hands:75,speed:75,block:75,rush:75,defense:75},potential:90,xp:0,stats:{snaps:0}});
  league={clubs:Object.fromEntries(TEAMS.map(team=>{const roster=POSITIONS.map((pos,i)=>player(team,pos,i));return [team,{team,roster,depth:roster.map(p=>p.id)}];}))};
 }
 const result={schema:1,sourcePin:pin,config:copy(config),cursor:0,totals:{drives:0,snaps:0,observations:0},league:copy(league),last:null};validate(result,pin);return result;
}
function nextJob(checkpoint){
 const c=checkpoint.config,i=checkpoint.cursor;if(i>=totalJobs(c))return null;
 const perSeason=c.rounds*c.repetitions*32,season=Math.floor(i/perSeason),local=i%perSeason,round=Math.floor(local/(32*c.repetitions)),match=Math.floor(local/2)%16,direction=local%2,repetition=Math.floor(local/32)%c.repetitions;
 const rotation=TEAMS.slice();for(let j=0;j<round;j++)rotation.splice(1,0,rotation.pop());
 const pair=[rotation[match],rotation[31-match]];return {id:i,year:c.startYear+season,week:round+1,off:pair[direction],def:pair[1-direction],seed:c.seed+i,spot:[15,25,45,70][(repetition+match)%4],budget:c.budget};
}
function advance(source,worker,pin,checkpoint,limit=1){
 validate(checkpoint,pin);if(!integer(limit,1,128))throw Error('Invalid batch size');
 const api=productionAPI(source),next=copy(checkpoint);
 for(let n=0;n<limit;n++){
  const job=nextJob(next);if(!job)break;
  const club=next.league.clubs[job.def],context={year:job.year,week:job.week,team:job.def,opp:job.off,roster:club.roster,depth:club.depth,cpuLeague:next.league,quarter:1,seconds:900};
  const input={...api.opponentPhysicsInput(context,job.spot,job.seed,job.budget,true),cpuOptionRoutes:true,...(next.config.defensiveLearning===true?{cpuDefensiveLearning:true}:{}),...(next.config.receiverCoordination===true?{receiverCoordination:'shared-option-v1'}:{})},before=JSON.stringify(input),receipt=worker.simulateOpponentDrive(input);
  if(JSON.stringify(input)!==before||!api.validOpponentPhysics(receipt,input))throw Error('Rejected physical training receipt '+job.id);
  // Tighten attribution for the persistent path, including exact snap index and actual scheme.
  const unique=new Set(),snap=v=>{if(typeof v?.snapId!=='string'||!v.snapId.startsWith(job.seed+':'))return -1;const s=v.snapId.slice(String(job.seed).length+1),i=Number(s);return integer(i,0,receipt.snaps-1)&&String(i)===s?i:-1;};
  for(const v of receipt.qbAgentEvidence){const i=snap(v),k='qb:'+v.snapId;if(i<0||unique.has(k)||!['qb-short','qb-long','qb-normal','qb-late','qb-redzone'].includes(v.context)||!['quick','intermediate','deep'].includes(v.action)||receipt.playLog[i].result!==v.result||receipt.playLog[i].gain!==v.gain)throw Error('Rejected QB training attribution');unique.add(k);}
  for(const v of receipt.playerRoleEvidence){const i=snap(v),k=v.playerId+':'+v.snapId,trait=i>=0?input.defensiveTraits[receipt.playLog[i].scheme]:null,player=club.roster.find(p=>p.id===v.playerId&&club.depth.includes(p.id));
   if(i<0||unique.has(k)||!trait||![...trait.cv,...trait.ru].some(p=>p.id===v.playerId)||!player||!api.playerArchetypeCatalog(player.pos).includes(v.role)||!['def-pass','def-run'].includes(v.context))throw Error('Rejected defensive training attribution');unique.add(k);
  }
  const event={clockDetail:{opponentSource:'physics',opponentSnaps:receipt.snaps,qbAgentEvidence:receipt.qbAgentEvidence,offensiveEvidence:receipt.offensiveEvidence}};
  api.applyOpponentAgentEvidence(context,event);api.applyCPUOffenseEvidence(context,event);
  for(const v of receipt.playerRoleEvidence){const p=club.roster.find(p=>p.id===v.playerId),key=job.year+':'+job.week+':'+v.snapId;
   if(api.observePositionAssignment(p,v,{snapId:key})){api.observeDecisionAgent(p,v.context,v.role,Number(v.success),key);api.developPositionIntelligence(p,{...v,kind:'assignment'},{year:job.year,snapId:key,opponent:job.off});}
  }
  next.cursor++;next.totals.drives++;next.totals.snaps+=receipt.snaps;next.totals.observations+=receipt.qbAgentEvidence.length+receipt.playerRoleEvidence.length+receipt.offensiveEvidence.length;
  next.last={...job,snaps:receipt.snaps,points:receipt.points};
 }
 validate(next,pin);return next;
}
module.exports={create,advance,nextJob,validate,totalJobs};
if(require.main===module){
 const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),root=path.join(__dirname,'..'),source=fs.readFileSync(path.join(root,'index.html'),'utf8'),workerFile=path.join(root,'engine/simulation-worker.js'),worker=require(workerFile);
 const pin=crypto.createHash('sha256').update(source).update(fs.readFileSync(workerFile)).update(fs.readFileSync(__filename)).digest('hex');
 const file=process.argv[2],limit=Number(process.argv[3]||8);if(!file)throw Error('Usage: node scripts/league_training_checkpoint.cjs CHECKPOINT.json [batchSize]');
 // Exclusive lock prevents concurrent writers; temp file + rename prevents partial checkpoint publication.
 const lock=file+'.lock',fd=fs.openSync(lock,'wx');let tmp=null;
 try{const current=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):create(source,pin,{seed:170001,rounds:4,repetitions:8,seasons:2,startYear:1,budget:60});
  const next=advance(source,worker,pin,current,limit);tmp=file+'.tmp-'+process.pid;const out=fs.openSync(tmp,'wx');try{fs.writeFileSync(out,JSON.stringify(next));fs.fsyncSync(out);}finally{fs.closeSync(out);}fs.renameSync(tmp,file);tmp=null;
  console.log(JSON.stringify({cursor:next.cursor,total:totalJobs(next.config),totals:next.totals,last:next.last,complete:next.cursor===totalJobs(next.config)},null,2));
 }finally{if(tmp&&fs.existsSync(tmp))fs.unlinkSync(tmp);fs.closeSync(fd);fs.unlinkSync(lock);}
}
