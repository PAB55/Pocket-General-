'use strict';
// Integrated synthetic physical self-play. All rewards come from actual executed trajectories.
// This is an offline audit, not a release gate or NFL tracking validation.
const fs=require('node:fs'),path=require('node:path');
function audit(source,worker,createLab,seed=61261,train=180,holdout=60,reference=null){
 if(!Number.isSafeInteger(seed)||!Number.isInteger(train)||train<60||train>3000||!Number.isInteger(holdout)||holdout<30||holdout>1200)throw Error('Invalid audit budget');
 const lines=source.split('\n'),get=n=>{const i=lines.findIndex(l=>l.startsWith('function '+n+'('));if(i<0)throw Error(n);return lines[i].endsWith('}')?lines[i]:lines.slice(i,lines.findIndex((l,j)=>j>i&&l==='}')+1).join('\n')};
 const names=['hash32','rng','routeFor','deepCount','manScheme','opponentDefensiveTraits','playerArchetypeCatalog','observePositionAssignment','playerDevelopmentProfile','legacyPlayerDevelopmentStyle','qbDevelopmentStyle','positionalPolicySnapshot','observePositionalPolicy','observedCutSample','observedOptionSample','passBlockObservations','runBlockObservations','protectionAssignments','observeDecisionAgent','chooseAgentAction','opponentQBDecision','opponentQBContext','adaptiveDefenseBucket','defenseLearningUpdate','learnedCoverageWeights','rosterBlock'];
 const start=lines.findIndex(l=>l.startsWith('const runConcepts=')),last=lines.findIndex((l,i)=>i>start&&l==='};');
 const api=new Function('const cl=(x,a,b)=>Math.max(a,Math.min(b,x)),rosterOL=c=>c.roster;let calledRun=null,passStyle="standard";'+lines.slice(start,last+1).join('\n')+'\n'+names.map(get).join('\n')+';return {'+names.join(',')+',runConcepts,setCall:(r,s)=>{calledRun=r;passStyle=s}}')();
 const lab=createLab(source,worker),schemes=['Cover 1','Cover 2','Cover 3','Cover 4','Cover 0 blitz','Cover 2 Man'],runs=['INSIDE ZONE','OUTSIDE ZONE','POWER','COUNTER','DUO','TOSS'],clone=x=>JSON.parse(JSON.stringify(x)),mean=a=>a.length?a.reduce((s,x)=>s+x,0)/a.length:null,cl=(x,a,b)=>Math.max(a,Math.min(b,x));
 const roster=(positions,prefix)=>positions.map((pos,i)=>({id:prefix+i,pos,attrs:{defense:75+(i%5)-2,block:75+(i%5)-2}}));
 const neutral={qb:{id:'qb',pos:'QB'},rx:roster(['WR','WR','TE','WR','RB'],'rx'),ol:roster(['LT','LG','C','RG','RT'],'ol'),def:{roster:roster(['EDGE','EDGE','DT','DT','LB','LB','LB','CB','CB','S','S'],'d')},scout:{}};
 neutral.def.depth=neutral.def.roster.map(p=>p.id);const learned=clone(neutral),counts={qb:0,movement:0,block:0,defense:0,scout:0},outcomes={};
 function play(q,off,def,trace=false){
  const random=api.rng(api.hash32(q.key+':common')),isRun=random()<(q.context==='short'?.60:q.context==='long'?.22:q.context==='redzone'?.48:.43),runName=runs[Math.floor(random()*runs.length)],ctx=api.opponentQBContext(q.down,q.need,q.spot,false,0);
  const choice=api.opponentQBDecision(off.qb,ctx,random),policy=choice==='quick'?'quick':choice==='deep'?'vertical':'balanced',weights=api.learnedCoverageWeights(schemes.map(d=>[d,1]),q,def.scout.defenseLearning,'LAB');
  let u=random()*weights.reduce((s,x)=>s+x[1],0),scheme=weights.at(-1)[0];for(const [d,w] of weights){u-=w;if(u<=0){scheme=d;break;}}
  const v=lab.input(q,scheme),nr=v.scenarioInfo.rush;v.scenarioInfo.defensiveTraits=api.opponentDefensiveTraits(def.def,scheme,nr,11-nr);
  v.RECEIVERS.forEach((r,i)=>r[6]=api.positionalPolicySnapshot(off.rx[i]));
  let concept=null,slot=1;
  if(isRun){concept={name:runName,...api.runConcepts[runName],dir:q.mirror||1};v.passStyle='rpo';v.calledRun=concept;v.mir=1;v.s[6]=['slant','quickout','hitch','slant','check'].map((name,i)=>api.routeFor(name,[-23,-10,8,23,4][i],i===4?-5:i===1||i===2?-1.5:0,i===4?1:i<2?1:-1,q.need,100-q.spot,i));}
  else if(q.seed%3===0){const [x,z]=v.s[6][slot][0];v.s[6][slot]=api.routeFor('option',x,z,x<0?1:-1,q.need,100-q.spot,slot);v.hot[slot]='OPTION';}
  api.setCall(concept,v.passStyle);v.blockRatings=off.ol.map((_,k)=>api.rosterBlock({roster:off.ol},k));
  const job=isRun?{kind:'agent-run',learningTrace:trace}:{kind:'agent-snap',policy,diagnostics:true,learningTrace:trace};
  const e=worker.calculateSimulation(v,job);if(!Number.isFinite(e.epa)||!Number.isFinite(e.gain)||trace&&!e.learningTrace)throw Error('Invalid physical evidence');
  if(trace){
   const t=e.learningTrace,id=q.key,seen=new Set(),observe=m=>{if(m&&!seen.has(m.i)&&api.observePositionalPolicy(off.rx[m.i],m,id)){seen.add(m.i);counts.movement++;}};
   observe(api.observedCutSample(t));
   if(!isRun&&v.hot[slot]==='OPTION')observe(api.observedOptionSample(t.sim,slot,v.s[6][slot].at(-2),v.mir,t.release??t.end,1/60));
   const blocks=isRun?api.runBlockObservations(off.rx.concat(off.ol),t.runBlockSamples,concept):api.passBlockObservations(off.ol,api.protectionAssignments(t.sim[0].ru,t.sim[0].ol,[],0),t.sim,t.release??t.end,1/60);
   for(const x of blocks){const p=off.ol.concat(off.rx).find(p=>p.id===x.playerId);if(api.observePositionAssignment(p,x,{snapId:id}))counts.block++;}
   for(const x of e.playerRoleEvidence||[]){const p=def.def.roster.find(p=>p.id===x.playerId);if(api.observePositionAssignment(p,x,{snapId:id}))counts.defense++;}
   if(!isRun){const reward=e.result==='INTERCEPTION'?0:e.result==='SACK'?.12:e.result==='INCOMPLETE'?.25:cl(.30+.30*Number(e.conversion)+.025*Math.min(e.gain,16)+.12*Number(e.td),0,1);if(api.observeDecisionAgent(off.qb,ctx,choice,reward,id))counts.qb++;}
   if(api.defenseLearningUpdate(def.scout,{...q,team:'LAB',coverage:scheme,result:e.result,gain:e.gain,depth:e.intendedAir,release:e.release,family:isRun?['OUTSIDE ZONE','TOSS'].includes(runName)?'perimeter':'interior':choice==='quick'?'quick':choice==='deep'?'deep':'intermediate',snapId:id}))counts.scout++;
   outcomes[e.result]=(outcomes[e.result]||0)+1;
  }
  return {...e,isRun,scheme};
 }
 for(let i=0;i<train;i++)play(lab.scenario('integrated-train:'+seed+':'+i),learned,learned,true);
 const frozen=JSON.stringify([neutral,learned]),metrics=rows=>{const r=rows.filter(e=>e.isRun),p=rows.filter(e=>!e.isRun),a=p.filter(e=>Number.isFinite(e.intendedAir)),c=a.filter(e=>e.result==='COMPLETE');return {n:rows.length,epa:mean(rows.map(e=>e.epa)),runRate:r.length/rows.length,rushGain:mean(r.filter(e=>e.result==='HANDOFF').map(e=>e.gain)),failedMesh:r.filter(e=>e.failedMesh).length,completion:mean(a.map(e=>Number(e.result==='COMPLETE'))),interception:mean(a.map(e=>Number(e.result==='INTERCEPTION'))),sack:mean(p.map(e=>Number(e.result==='SACK'))),completeGain:mean(c.map(e=>e.gain)),release:mean(a.map(e=>e.release)),attempts:a.length,dropbacks:p.length};};
 const paired=(a,b)=>{const d=b.map((x,i)=>x.epa-a[i].epa),delta=mean(d),se=Math.sqrt(d.reduce((s,x)=>s+(x-delta)**2,0)/(d.length-1)/d.length);return {delta,lower95:delta-1.96*se,upper95:delta+1.96*se};};
 const cohorts=[];for(let k=0;k<2;k++){const arms=[[],[],[],[]];for(let i=0;i<holdout;i++){const q=lab.scenario('integrated-holdout:'+seed+':'+k+':'+i,true);for(let a=0;a<4;a++)arms[a].push(play(q,a&1?learned:neutral,a&2?learned:neutral));}
  cohorts.push({cohort:k,baseline:metrics(arms[0]),offenseOnly:metrics(arms[1]),defenseOnly:metrics(arms[2]),both:metrics(arms[3]),offenseDelta:paired(arms[0],arms[1]),defenseDeltaOffensiveEPA:paired(arms[0],arms[2]),combinedDelta:paired(arms[0],arms[3])});}
 if(frozen!==JSON.stringify([neutral,learned]))throw Error('Frozen policies mutated');
 return {schema:1,scope:'Synthetic fixed roster identities, diverse situations; actual production trajectories; default QB physics; no live deployment or full-game validation. No independent NFL tracking.',seed,training:{snaps:train,counts,outcomes},evaluation:{situations:holdout*2,evaluations:holdout*8,cohorts},reference,policies:learned,deploy:false};
}
module.exports={audit};
if(require.main===module){const root=path.join(__dirname,'..'),source=fs.readFileSync(path.join(root,'index.html'),'utf8'),worker=require('../engine/simulation-worker.js'),base=require('./physics_self_play.cjs').createLab,diverse=require('./diverse_physics_lab.cjs').createDiverseLab;console.log(JSON.stringify(audit(source,worker,(s,w)=>diverse(s,w,base),Number(process.argv[2]||61261),Number(process.argv[3]||180),Number(process.argv[4]||60),JSON.parse(fs.readFileSync(path.join(root,'data/calibration/2026.json'),'utf8')).league),null,2));}
