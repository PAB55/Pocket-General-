'use strict';
// Physics self-play uses the production worker; synthetic scenarios and arcade EP, never NFL claims.
const fs=require('node:fs'),path=require('node:path');
function createLab(source,worker){
 const a=source.split('\n'),get=n=>{const i=a.findIndex(l=>l.startsWith('function '+n+'('));if(i<0)throw Error(n);return a[i].endsWith('}')?a[i]:a.slice(i,a.findIndex((l,j)=>j>i&&l==='}')+1).join('\n')};
 const {routeFor,coverageLayout,hash32,rng}=new Function('const cl=(v,a,b)=>Math.max(a,Math.min(b,v));'+['routeFor','coverageLayout','hash32','rng'].map(get).join('\n')+';return {routeFor,coverageLayout,hash32,rng}')();
 const offense=['balanced','quick','vertical','patient','late','hold'],defense=['Cover 1','Cover 2','Cover 3','Cover 4','Cover 0 blitz','Cover 2 Man'],concepts=[['go','dig','cross','hitch','flat'],['slant','out','cross','hitch','flat'],['post','seam','dig','curl','check'],['go','corner','cross','out','swing'],['hitch','cross','seam','post','flat'],['slant','seam','out','go','swing']];
 const clone=x=>JSON.parse(JSON.stringify(x)),blank=()=>({}),mean=a=>a.reduce((x,y)=>x+y,0)/Math.max(1,a.length);
 function scenario(key,held=false){
  const r=rng(hash32('physics-scenario:'+key)),spot=15+Math.floor(r()*77),down=1+Math.floor(r()*3),need=Math.min(100-spot,2+Math.floor(r()*14)),context=spot>=80?'redzone':need<=4?'short':down>=2&&need>=9?'long':'normal',pool=held?concepts.slice(4):concepts.slice(0,4),routes=pool[Math.floor(r()*pool.length)],variant=Math.floor(r()*6),quality=held?.94+r()*.12:.97+r()*.06;
  return {key,spot,down,need,context,routes,variant,quality,seed:hash32('physics-play:'+key),mirror:r()<.5?-1:1};
 }
 function input(q,scheme){
  const nr=scheme==='Cover 0 blitz'?6:4,room=100-q.spot;
  return {s:['LAB',['','1st','2nd','3rd'][q.down],q.need,q.spot,3.4,scheme,q.routes.map((name,i)=>routeFor(name,[-23,-10,8,23,4][i],i===4?-5:i===1||i===2?-1.5:0,i===4?1:i<2?1:-1,q.need,room,i)),coverageLayout(scheme,nr)],scenarioInfo:{variant:q.variant,rush:nr},seedPlay:q.seed,hot:{},eyes:[],extended:false,ex:0,side:0,mir:q.mirror,preState:null,motionLog:[],difficulty:1.13,selectedQB:'Generic',PROFILES:{Generic:[2.8,15,8,0,90,1,7.2]},RECEIVERS:Array.from({length:5},(_,i)=>['LAB',3,65,8,0,(i===4?9.2:i===2?8.7:9.5)*q.quality]),protection:{slide:0,extra:0},passStyle:'standard',calledRun:null,aud:0,protectionChanged:false,blockRatings:[0,0,0,0,0],opponentPressure:1,campaign:false};
 }
 function pick(policy,context,actions,random,training,baseline){
  if(training&&random()<.20)return actions[Math.floor(random()*actions.length)];
  const stats=policy[context]||{},prior=action=>action===baseline?.08:0;
  return actions.map(action=>{const x=stats[action],weight=Math.min(1,(x?.n||0)/15);return {action,score:prior(action)+(x?.mean||0)*weight+random()*.025};}).sort((a,b)=>b.score-a.score)[0].action;
 }
 function learn(policy,context,action,reward){const r=(policy[context]??={})[action]??={n:0,mean:0};r.n++;r.mean+=(Math.max(-3,Math.min(3,reward))-r.mean)/Math.min(40,r.n);}
 function play(q,o,d){const e=worker.calculateSimulation(input(q,d),{kind:'agent-snap',policy:o});if(!Number.isFinite(e.epa)||!Number.isFinite(e.gain)||!['COMPLETE','INCOMPLETE','INTERCEPTION','SACK','THROW AWAY','PLAY DEAD'].includes(e.result))throw Error('Invalid physics result');return e;}
 function metric(events){return {n:events.length,epa:mean(events.map(e=>e.epa)),yards:mean(events.map(e=>e.gain)),completion:mean(events.map(e=>Number(e.result==='COMPLETE'))),turnover:mean(events.map(e=>Number(e.result==='INTERCEPTION'))),sack:mean(events.map(e=>Number(e.result==='SACK'))),conversion:mean(events.map(e=>Number(e.conversion))),meanPocket:mean(events.map(e=>e.pocketLimit)),pressureAtRelease:mean(events.filter(e=>Number.isFinite(e.pressure)).map(e=>e.pressure)),meanRelease:mean(events.filter(e=>Number.isFinite(e.release)).map(e=>e.release)),contactBefore3:mean(events.map(e=>Number(e.contactTime!==null&&e.contactTime<=3)))};}
 function paired(a,b,sign=1){const d=a.map((e,i)=>sign*(b[i].epa-e.epa)),delta=mean(d),se=Math.sqrt(d.reduce((v,x)=>v+(x-delta)**2,0)/Math.max(1,d.length-1)/Math.max(1,d.length));return {n:d.length,delta,se,lower95:delta-1.96*se,upper95:delta+1.96*se};}
 function gate(stats,baseline,trained,side){const checks={sample:stats.n>=200,positiveLowerBound:stats.lower95>0,practicalEffect:stats.delta>=.05,turnoverGuard:side==='offense'?trained.turnover<=baseline.turnover+.015:trained.turnover>=baseline.turnover-.015,sackGuard:side==='offense'?trained.sack<=baseline.sack+.02:trained.sack>=baseline.sack-.02};return {eligible:Object.values(checks).every(Boolean),checks,action:'shadow only; no automatic deployment'};}
 function run(seed=1,train=120,evaluate=80){
  if(!Number.isInteger(seed)||!Number.isInteger(train)||!Number.isInteger(evaluate)||train<1||train>10000||evaluate<1||evaluate>2000)throw Error('Invalid budget');
  const op=blank(),dp=blank(),random=rng(hash32('policy:'+seed)),counts={};
  for(let i=0;i<train;i++){const q=scenario('train:'+seed+':'+i),o=pick(op,q.context,offense,random,true,'balanced'),d=pick(dp,q.context,defense,random,true,'Cover 3'),e=play(q,o,d);const referenceD=d==='Cover 3'?e:play(q,o,'Cover 3');learn(op,q.context,o,e.epa);learn(dp,q.context,d,referenceD.epa-e.epa);counts[e.result]=(counts[e.result]||0)+1;}
  const frozen=JSON.stringify([op,dp]),ob=[],ot=[],db=[],dt=[];
  for(let i=0;i<evaluate;i++){const q=scenario('held:'+seed+':'+i,true),r=rng(hash32('held-choice:'+q.key)),heldD=defense[Math.floor(r()*defense.length)],heldO=offense[Math.floor(r()*offense.length)],o=pick(op,q.context,offense,r,false,'balanced'),d=pick(dp,q.context,defense,r,false,'Cover 3');ob.push(play(q,'balanced',heldD));ot.push(o==='balanced'?ob.at(-1):play(q,o,heldD));db.push(play(q,heldO,'Cover 3'));dt.push(d==='Cover 3'?db.at(-1):play(q,heldO,d));}
  if(JSON.stringify([op,dp])!==frozen)throw Error('Evaluation mutated training policy');
  const offenseComparison=paired(ob,ot),defenseComparison=paired(db,dt,-1),offenseBaseline=metric(ob),offenseTrained=metric(ot),defenseBaseline=metric(db),defenseTrained=metric(dt);
  return {schema:1,scope:'synthetic pass-only production physics; arcade EP; held-out route families; not NFL calibrated',seed,training:{snaps:train,outcomes:counts},evaluation:{pairedScenarios:evaluate,policyEvaluations:evaluate*4,offenseBaseline,offenseTrained,defenseBaseline,defenseTrained,offenseComparison,defenseComparison},promotion:{offense:gate(offenseComparison,offenseBaseline,offenseTrained,'offense'),defense:gate(defenseComparison,defenseBaseline,defenseTrained,'defense')},policies:clone({offense:op,defense:dp})};
 }
 return {run,play,scenario,gate,input};
}
module.exports={createLab};
if(require.main===module){const root=path.join(__dirname,'..'),lab=createLab(fs.readFileSync(path.join(root,'index.html'),'utf8'),require('../engine/simulation-worker.js'));console.log(JSON.stringify(lab.run(Number(process.argv[2]||1),Number(process.argv[3]||120),Number(process.argv[4]||80)),null,2));}
