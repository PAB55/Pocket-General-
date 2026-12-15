'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
function verify(s,worker,createLab){
 const a=s.split('\n'),get=n=>{const i=a.findIndex(l=>l.startsWith('function '+n+'('));if(i<0)throw Error(n);return a[i].endsWith('}')?a[i]:a.slice(i,a.findIndex((l,j)=>j>i&&l==='}')+1).join('\n')};
 const trait=new Function('const cl=(x,a,b)=>Math.max(a,Math.min(b,x));'+['deepCount','manScheme','opponentDefensiveTraits'].map(get).join('\n')+';return opponentDefensiveTraits')();
 const positions=['EDGE','EDGE','DT','DT','LB','LB','LB','CB','CB','S','S'],club={depth:positions.map((_,i)=>String(i)),roster:positions.map((pos,i)=>({id:String(i),pos,attrs:{defense:75}}))};
 const find=(t,id)=>t.ru.concat(t.cv).find(x=>x.id===id),cb=club.roster[7],edge=club.roster[0],snapshot=JSON.stringify(club),neutral=trait(club,'Cover 3',4,7);
 assert.equal(JSON.stringify(club),snapshot);assert(neutral.ru.concat(neutral.cv).every(p=>p.rating===75));
 cb.assignmentDevelopment={roles:{'Zone corner':{n:24,wins:24}}};assert.equal(find(trait(club,'Cover 3',4,7),cb.id).rating,75);
 cb.assignmentDevelopment.roles['Zone corner']={n:100,wins:100};
 assert(find(trait(club,'Cover 3',4,7),cb.id).rating>75);assert.equal(find(trait(club,'Cover 2 Man',4,7),cb.id).rating,75);
 edge.assignmentDevelopment={roles:{'Speed rusher':{n:100,wins:0}}};assert.equal(find(trait(club,'Cover 3',4,7),edge.id).rating,72);
 const learned=trait(club,'Cover 3',4,7);assert.equal(find(learned,'8').rating,75);assert.equal(cb.attrs.defense,75);assert.equal(JSON.stringify(learned),JSON.stringify(trait(JSON.parse(JSON.stringify(club)),'Cover 3',4,7)));
 const lab=createLab(s,worker),q=lab.scenario('learned-defender-test',true),v=lab.input(q,'Cover 3'),run=t=>worker.calculateSimulation({...v,scenarioInfo:{...v.scenarioInfo,defensiveTraits:t}});
 const base=run(neutral),trained=run(learned);assert(JSON.stringify(base.sim)!==JSON.stringify(trained.sim));assert.equal(JSON.stringify(trained),JSON.stringify(run(learned)));
 cb.assignmentDevelopment.roles['Zone corner']={n:25,wins:26};assert.equal(find(trait(club,'Cover 3',4,7),cb.id).rating,75);
 cb.injury={weeks:2};assert(!find(trait(club,'Cover 3',4,7),cb.id));assert.equal(new Set(learned.ru.concat(learned.cv).map(p=>p.id)).size,11);
 return {passed:true,neutralStart:true,minimumEvidence:true,schemeIsolation:true,negativeEvidence:true,bounded:true,unmodifiedBaseAttributes:true,saveRoundtrip:true,physicalTrajectoriesChanged:true,deterministic:true,invalidEvidenceRejected:true,injuredExcluded:true};
}
module.exports=verify;if(require.main===module){const root=path.join(__dirname,'..');console.log(verify(fs.readFileSync(path.join(root,'index.html'),'utf8'),require('../engine/simulation-worker.js'),require('./physics_self_play.cjs').createLab));}
