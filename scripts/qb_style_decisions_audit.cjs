'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..'),src=fs.readFileSync(path.join(root,'index.html'),'utf8'),worker=require('../engine/simulation-worker.js');
const profile=JSON.parse(fs.readFileSync(path.join(root,'data/profiles/2026.json'),'utf8')).profile;
const get=n=>{const l=src.split('\n'),i=l.findIndex(x=>x.startsWith('function '+n+'('));assert(i>=0,n);return l[i].endsWith('}')?l[i]:l.slice(i,l.findIndex((x,j)=>j>i&&x==='}')+1).join('\n');};
const api=new Function('const cl=(x,a,b)=>Math.max(a,Math.min(b,x));'+['rankQBStyles','rankQBPerformance','qbStyleSample','gameRating'].map(get).join('\n')+';return {rankQBStyles,rankQBPerformance,qbStyleSample,gameRating};')();
const round=v=>Number(v.toFixed(3));
const references=profile.qbs,rank=(u,n)=>api.rankQBStyles(u,references,profile.qbTeams,n);
const preset=[{label:'quick',release:.90,score:c=>c.catchChance-3*c.pickRisk-.018*Math.max(0,c.diagnostics.targetDepth)},{label:'vertical',release:1.76,score:c=>.065*Math.max(0,c.diagnostics.targetDepth)+c.catchChance-1.6*c.pickRisk}];
function attempt(input,p){
 const opts=worker.calculateSimulation(input,{kind:'throw-probe',release:p.release,diagnostics:true});
 if(!opts.available)return null;
 const q=opts.candidates.slice().sort((a,b)=>p.score(b)-p.score(a)||a.receiver-b.receiver||a.type.localeCompare(b.type))[0];
 const d=q.diagnostics;
 const sim=worker.calculateSimulation(input).sim,idx=p.release/(1/60),i=Math.floor(idx),j=Math.ceil(idx),u=idx-i;
 const lerp=(a,b)=>({x:a.x+(b.x-a.x)*u,z:a.z+(b.z-a.z)*u});
 const r=lerp(sim[i].rx[q.receiver],sim[j].rx[q.receiver]);
 const releaseCV=Math.min(...sim[i].cv.map((a,k)=>{const b=lerp(a,sim[j].cv[k]);return Math.hypot(r.x-b.x,r.z-b.z);}));
 const arrival=d.actualAttempt?.separation;
 const tight=(q.result==='COMPLETE'&&Number.isFinite(arrival)?arrival:releaseCV)<=1;
 return {time:p.release,depth:d.targetDepth,tight,target:q.receiver,type:q.type,catch:q.result==='COMPLETE',pick:q.result==='INTERCEPTION',decisionTight:d.releaseSeparation<=1,outcomeSensitive:Number.isFinite(arrival)&&(arrival<=1)!==(releaseCV<=1)};
}
const read=(plays)=>{const u=api.qbStyleSample(null,plays).u,r=rank(u,plays.length);return {u:u.map(round),names:r.slice(0,3).map(x=>x.name),table:r,count:plays.length,margin:round(r[1].distance-r[0].distance)};};
const data=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));assert.equal(data.length,25);
const blocks=Object.groupBy(data,f=>f.day);
const sessions=[];
for(const [day,fixtures] of Object.entries(blocks)){
 assert.equal(fixtures.length,5);
 for(const p of preset){
  const plays=fixtures.map(f=>attempt(f,p)).filter(Boolean);if(!plays.length)continue;
  const full=read(plays),loo=plays.length>1?plays.map((_,i)=>read(plays.filter((__,j)=>j!==i))):[];
  sessions.push({day,policy:p.label,count:full.count,means:full.u,names:full.names,margin:full.margin,releaseOnlyTop:read(plays.map(x=>({...x,tight:x.decisionTight}))).names[0],outcomeSensitive:plays.filter(x=>x.outcomeSensitive).length,alternate:loo.filter(x=>x.names[0]!==full.names[0]).length,fullNotEvenTop3:loo.filter(x=>!x.names.includes(full.names[0])).length,totalLoo:loo.length});
 }
}
// One changed modeled result at fixed release behavior. Keep style metrics fixed;
// do not imply that a five-pass rating measures a player's true ability.
const u=[2.55,20,7.5],r=rank(u,5);
const lines=[{label:'3/5, 36 yards, no TD/INT',completions:3,passYds:36,td:0,picks:0},{label:'same, with a pick replacing a miss',completions:3,passYds:36,td:0,picks:1},{label:'4/5, 48 yards',completions:4,passYds:48,td:0,picks:0},{label:'same, last catch was a TD',completions:4,passYds:48,td:1,picks:0},{label:'saturated five-play rating',completions:5,passYds:95,td:1,picks:0}].map(f=>{
 const [x]=api.rankQBPerformance({attempts:5,...f},r);return {line:f.label,ownRating:x.rating,reference:x.name,referenceRating:x.referenceRating,style:r[0].name};
});
console.log(JSON.stringify({scope:'2026 bundled references. Decision policies are forecast-selected counterfactuals, not player or NFL results.',sessions,lines,styleReferences:r.length,referenceRatingRange:[Math.min(...r.map(x=>x.reference[4])),Math.max(...r.map(x=>x.reference[4]))]},null,2));
