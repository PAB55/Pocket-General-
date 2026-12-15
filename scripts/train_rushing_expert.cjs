'use strict';
// Empirical-Bayes receiver expert. Fits prior strength on weeks 4–12; freezes it for weeks 13–14.
const fs=require('node:fs'),path=require('node:path');
const specs={efficiency:['efficiency','rushAttempts'],timeToLos:['avgTimeToLos','rushAttempts'],yardsPerCarry:['avgRushYards','rushAttempts'],ryoePerAttempt:['rushYardsOverExpectedPerAtt','rushAttempts']};
const roles=['RB','FB','QB'];
function ingest(packs){
 const out=[],seen=new Set();
 for(const p of packs){if(p.season!==2026||p.seasonType!=='REG'||!Number.isInteger(p.week)||!Array.isArray(p.stats))throw Error('Invalid weekly source');
 for(const r of p.stats){const id=r.player?.gsisId,role=r.player?.position||r.position;if(!id||!roles.includes(role))continue;const key=p.week+':'+id;if(seen.has(key))throw Error('Duplicate player/week '+key);seen.add(key);let vals={};
 for(const [name,[v,w]] of Object.entries(specs))if(Number.isFinite(r[v])&&Number.isFinite(r[w])&&r[w]>0)vals[name]={v:r[v],w:r[w]};out.push({week:p.week,id,name:r.playerName,role,vals});}}
 return out.sort((a,b)=>a.week-b.week||a.id.localeCompare(b.id));
}
function stats(rows,metric){
 const groups={},players={},total={w:0,s:0};
 for(const r of rows){const x=r.vals[metric];if(!x)continue;const g=groups[r.role]??={w:0,s:0},p=players[r.id]??={w:0,s:0,name:r.name,role:r.role};for(const a of [g,p,total]){a.w+=x.w;a.s+=x.w*x.v;}}
 return {groups,players,total};
}
function predict(s,r,k,method='shrink'){
 const g=s.groups[r.role]||s.total,p=s.players[r.id],mean=g.w?g.s/g.w:s.total.w?s.total.s/s.total.w:0;
 if(method==='role'||!p||!p.w)return mean;
 if(method==='player')return p.s/p.w;
 return (p.s+k*mean)/(p.w+k);
}
function evaluate(rows,metric,k,method,first,last,history='rolling'){
 let n=0,w=0,ae=0,se=0,observed=0,predicted=0,known=0;
 for(let week=first;week<=last;week++){const s=stats(rows.filter(r=>r.week<(history==='frozen'?first:week)),metric);
 for(const r of rows.filter(r=>r.week===week)){const x=r.vals[metric];if(!x||!s.total.w)continue;let p=predict(s,r,k,method);n++;w+=x.w;known+=Number(!!s.players[r.id]);ae+=x.w*Math.abs(p-x.v);se+=x.w*(p-x.v)**2;observed+=x.w*x.v;predicted+=x.w*p;}}
 if(!w)throw Error('Empty validation '+metric);
 return {playerWeeks:n,knownPlayerWeeks:known,weight:w,mae:ae/w,rmse:Math.sqrt(se/w),observed:observed/w,predicted:predicted/w};
}
function train(packs){
 const rows=ingest(packs),metrics={},players={};
 if(!Array.from({length:14},(_,i)=>i+1).every(w=>rows.some(r=>r.week===w)))throw Error('Missing week');
 for(const metric of Object.keys(specs)){
 const choices=[4,8,16,32,64,128,256,512].map(k=>({k,score:evaluate(rows,metric,k,'shrink',4,12).rmse})).sort((a,b)=>a.score-b.score||a.k-b.k),k=choices[0].k;
 const trainStats=stats(rows.filter(r=>r.week<=12),metric),frozen=stats(rows,metric);
 const validation={model:evaluate(rows,metric,k,'shrink',13,14,'frozen'),roleBaseline:evaluate(rows,metric,k,'role',13,14,'frozen'),playerBaseline:evaluate(rows,metric,k,'player',13,14,'frozen')};
 metrics[metric]={priorWeight:k,tuning:choices,validation,rolePriors:Object.fromEntries(Object.entries(frozen.groups).map(([role,x])=>[role,{mean:x.s/x.w,weight:x.w}])),passesRoleGate:validation.model.rmse<validation.roleBaseline.rmse,passesPlayerGate:validation.model.rmse<validation.playerBaseline.rmse};
 for(const [id,p] of Object.entries(frozen.players)){const entry=players[id]??={name:p.name,role:p.role,metrics:{}};entry.metrics[metric]={mean:predict(frozen,{id,role:p.role},k),weight:p.w};}
 }
 return {schema:1,kind:'empirical-bayes-position-expert',season:2026,tuningWeeks:[4,12],validationWeeks:[13,14],deploymentFitWeeks:[1,14],playerWeeks:rows.length,uniquePlayers:new Set(rows.map(r=>r.id)).size,metrics,players,limitations:['Weekly qualified-rusher NGS aggregates, not individual runs or tracking frames.','Validation predictions use only weeks 1–12. Published player priors are refit through week 14 for future games, not for replaying validation weeks.','Efficiency, time to LOS and RYOE depend on blocking, run design and opponents; they are not pure ball-carrier attributes.','Shadow-only; does not alter live movement or outcomes.']};
}
module.exports={train,ingest,predict,stats};
if(require.main===module){const root=process.argv[2];if(!root)throw Error('Usage: node scripts/train_rushing_expert.cjs <directory of NGS REG_1.json through REG_14.json>');console.log(JSON.stringify(train(Array.from({length:14},(_,i)=>JSON.parse(fs.readFileSync(path.join(root,'REG_'+(i+1)+'.json'),'utf8')))),null,2));}
