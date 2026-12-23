'use strict';
// Prospective synthetic audit: command times are fixed before simulation. No live policy changes.
// Fixture adapted from PR #37's rollout_direction_audit.cjs.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const worker=require('../engine/simulation-worker.js');
const root=path.join(__dirname,'..'),source=fs.readFileSync(path.join(root,'engine/simulation-worker.js'),'utf8'),browser=fs.readFileSync(path.join(root,'index.html'),'utf8');
const cl=(x,a,b)=>Math.max(a,Math.min(b,x)),P=(x,z)=>({x,z}),dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
function extract(src,name){
 const lines=src.split('\n'),i=lines.findIndex(x=>x.startsWith('function '+name+'('));
 assert(i>=0,name);const end=lines[i].endsWith('}')?i:lines.findIndex((x,j)=>j>i&&x==='}');assert(end>=i,name);return lines.slice(i,end+1).join('\n');
}
for(const name of ['rolloutDistance','rolloutBrakingDistance','rolloutArc','pocketEscapeDirection'])assert.equal(extract(source,name),extract(browser,name),'direction parity: '+name);
const choose=new Function('cl','P','dist',"const scenarioInfo={playerRollout:true},PROFILES={QB:[0,0,0,0,0,0,7.2]},selectedQB='QB';"+['rolloutDistance','rolloutBrakingDistance','rolloutArc','pocketEscapeDirection'].map(n=>extract(source,n)).join('\n')+'\nreturn pocketEscapeDirection;')(cl,P,dist);
function fixture(i,start){
 const b={s:['ROLL','2nd',8,40,3.4,i%4===0?'Cover 1':i%4===1?'Cover 0 blitz':'Cover 3',[[[-23,0],[-23,20]],[[-10,-1.5],[-10,8],[1,8]],[[8,-1.5],[8,10]],[[23,0],[23,12]],[[4,-5],[4,0],[10,2]]],[[-18,5],[-8,5],[0,5],[8,5],[-18,15],[0,15],[18,15]]],scenarioInfo:{variant:i%6,rush:4},seedPlay:start+i,hot:{},eyes:[],extended:false,ex:0,side:0,mir:1,preState:null,motionLog:[],difficulty:1.13,selectedQB:'QB',PROFILES:{QB:[2.8,15,8,0,90,1,7.2]},RECEIVERS:Array.from({length:5},()=>['WR',3,65,8,0,9.2]),protection:{slide:0,extra:0},passStyle:'standard',calledRun:null,aud:0,protectionChanged:false,blockRatings:Array(5).fill(i%2?-.45:.15),opponentPressure:1,campaign:false};
 if(i%4===1){b.scenarioInfo.rush=6;b.s[7]=b.s[7].slice(0,5);}
 return b;
}

const thresholds=Object.freeze({catchChance:.60,pickRisk:.10,minDepth:0,minCatchSeparation:2});
function probe(input,release){
 const p=worker.calculateSimulation(input,{kind:'throw-probe',release,diagnostics:true});
 if(!p.available){assert.equal(p.candidates.length,0);return {alive:false,options:0,best:null};}
 const valid=p.candidates.filter(c=>{
  assert(Number.isFinite(c.catchChance)&&c.catchChance>=0&&c.catchChance<=1);
  assert(Number.isFinite(c.pickRisk)&&c.pickRisk>=0&&c.pickRisk<=1);
  const d=c.diagnostics;assert(d&&Number.isFinite(d.targetDepth));
  return c.pickRisk<=thresholds.pickRisk&&d.targetDepth>=thresholds.minDepth;
 });
 // Rank by modeled probability, not the realized completion or interception outcome.
 valid.sort((a,b)=>b.catchChance-a.catchChance||a.pickRisk-b.pickRisk||b.diagnostics.targetDepth-a.diagnostics.targetDepth||a.receiver-b.receiver||a.type.localeCompare(b.type));
 const viable=valid.filter(c=>c.catchChance>=thresholds.catchChance&&c.diagnostics.forecastReachable===true&&c.diagnostics.forecastCatchSeparation>=thresholds.minCatchSeparation);
 const c=viable[0]||valid[0];
 return {alive:true,options:new Set(viable.map(x=>x.receiver)).size,best:c?{receiver:c.receiver,type:c.type,catchChance:c.catchChance,pickRisk:c.pickRisk,depth:c.diagnostics.targetDepth,catchSeparation:c.diagnostics.forecastCatchSeparation,actual:c.result}:null};
}
function summarize(rows,key){
 const alive=rows.filter(r=>r[key].alive),viable=alive.filter(r=>r[key].options>0);
 return {scheduled:rows.length,alive:alive.length,viable:viable.length,uniqueReceiverOptions:viable.reduce((n,r)=>n+r[key].options,0),realizedCompletionsAmongViable:viable.filter(r=>r[key].best.actual==='COMPLETE').length,realizedPicksAmongViable:viable.filter(r=>r[key].best.actual==='INTERCEPTION').length};
}
function audit(start=447011,count=12){
 assert(Number.isSafeInteger(start)&&start>=0);assert(Number.isSafeInteger(count)&&count>0&&count<=128);
 const rows=[];let deadBeforeCommand=0;
 for(let i=0;i<count;i++){
  const b=fixture(i,start),ex=(90+18*(i%3))/60,frameIndex=Math.round(ex*60),release=(frameIndex+36)/60,open=worker.calculateSimulation(b);
  if(open.limit<=ex){deadBeforeCommand++;continue;}
  const f=open.sim[frameIndex],p=open.sim[Math.max(0,frameIndex-7)],q=P(0,-5-2.1*(1-Math.exp(-ex*3))),side=choose(q,f,true,p);
  assert([-1,1].includes(side));
  const extended=direction=>({...b,extended:true,ex,side:direction,scenarioInfo:{...b.scenarioInfo,playerRollout:true}});
  for(const direction of [-1,1]){
   const r=worker.calculateSimulation(extended(direction));
   assert.deepEqual(r.sim.slice(0,frameIndex+1),open.sim.slice(0,frameIndex+1),'pre-command invariant');
   assert(r.limit>=ex);
  }
  rows.push({seed:b.seedPlay,scheme:b.s[5],command:ex,release,side,pocket:probe(b,release),rollout:probe(extended(side),release),opposite:probe(extended(-side),release)});
 }
 assert.equal(rows.length+deadBeforeCommand,count);
 const groups={all:rows,blitz:rows.filter(r=>r.scheme==='Cover 0 blitz'),nonBlitz:rows.filter(r=>r.scheme!=='Cover 0 blitz')};
 return {scope:'Synthetic fixed-time paired audit. Forecast thresholds are exploratory, not calibrated NFL probabilities. Opposite direction is diagnostic only; no selection on outcomes. Dead-before-command snaps are counted separately.',start,count,deadBeforeCommand,thresholds,groups:Object.fromEntries(Object.entries(groups).map(([k,v])=>[k,Object.fromEntries(['pocket','rollout','opposite'].map(name=>[name,summarize(v,name)]))])),rows};
}
module.exports={audit};
if(require.main===module)console.log(JSON.stringify(audit(Number(process.argv[2]??447011),Number(process.argv[3]??12)),null,2));
