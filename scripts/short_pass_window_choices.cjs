'use strict';
// Observational replay of fixed decisions. Does not modify the simulation.
const assert=require('node:assert/strict'),fs=require('node:fs');
const w=require('../engine/simulation-worker'),{fixture}=require('./open_pocket_audit.cjs');
const centers=[.82,1.19,1.74],offset=.15,round=t=>+(t.toFixed(4));
function audit(inputs){
 const cohorts={},byPass={},examples=[];
 let decisions=0,controls=0,unavailableEarlier=0,unavailableLater=0;
 for(const input of inputs)for(const t of centers){
  const at=u=>w.calculateSimulation(input,{kind:'throw-probe',release:round(u),diagnostics:true});
  const center=at(t),early=at(t-offset),late=at(t+offset);
  for(const play of center.candidates){
   decisions++;
   const d=play.diagnostics,a=d.actualAttempt;
   const clean=d.targetDepth>=0&&d.targetDepth<=18&&d.pressure>=2.5&&d.releaseSeparation>=3&&!play.offTarget;
   if(!clean){controls++;continue;}
   const group=a?.separation<1.4?'closed at arrival':a?.separation>=3?'open at arrival':'other or no attempt';
   const candidates={
    earlier:early.candidates.find(x=>x.type===play.type&&x.receiver===play.receiver),
    later:late.candidates.find(x=>x.type===play.type&&x.receiver===play.receiver),
    flatter:play.type==='bullet'?null:center.candidates.find(x=>x.type==='bullet'&&x.receiver===play.receiver)
   };
   unavailableEarlier+=!candidates.earlier;unavailableLater+=!candidates.later;
   const eligible=x=>{
    if(!x)return false;
    const z=x.diagnostics;
    // Use modeled forecast geometry, not a lucky deterministic catch result.
    return z.releaseSeparation>=3&&z.pressure>=2.5&&z.targetDepth>=0&&z.targetDepth<=18&&
     z.forecastAttempt?.separation>=3&&z.forecastAttempt.reach<=1.05&&
     x.catchChance>=play.catchChance+.12&&x.pickRisk<=play.pickRisk+.005;
   };
   const qualifying=Object.keys(candidates).filter(k=>eligible(candidates[k]));
   for(const o of [cohorts[group]??={n:0,earlier:0,later:0,flatter:0,any:0,bothTimings:0},byPass[group+'/'+play.type]??={n:0,earlier:0,later:0,flatter:0,any:0,bothTimings:0}]){
    o.n++;for(const k of qualifying)o[k]++;
    o.any+=qualifying.length>0;
    o.bothTimings+=qualifying.includes('earlier')&&qualifying.includes('later');
   }
   if(group==='closed at arrival'&&qualifying.length&&examples.length<8){
    examples.push({seed:input.seedPlay,concept:input.s[0],scheme:input.s[5],time:t,pass:play.type,receiver:play.receiver,
      releaseSeparation:d.releaseSeparation,arrivalSeparation:a.separation,catch:play.catchChance,pick:play.pickRisk,
      alternatives:qualifying.map(k=>{const x=candidates[k];return {kind:k,catch:x.catchChance,pick:x.pickRisk,arrival:x.diagnostics.forecastAttempt.separation};})});
   }
  }
 }
 assert.equal(decisions,controls+Object.values(cohorts).reduce((n,g)=>n+g.n,0));
 return {inputs:inputs.length,decisions,controls,unavailableEarlier,unavailableLater,cohorts,byPass,examples};
}
const inputs=process.argv[2]?JSON.parse(fs.readFileSync(process.argv[2],'utf8')):[12643187,34960123].flatMap(seed=>Array.from({length:56},(_,i)=>fixture(i,seed)));
console.log(JSON.stringify(audit(inputs),null,2));
