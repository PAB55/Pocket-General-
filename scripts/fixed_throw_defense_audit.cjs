'use strict';
function fixedAudit(lab,worker,prior,seed,n){
 if(!Number.isSafeInteger(seed)||!Number.isInteger(n)||n<6||n>120||n%6)throw Error("Use complete six-coverage blocks");
 const schemes=["Cover 1","Cover 2","Cover 3","Cover 4","Cover 0 blitz","Cover 2 Man"],arms={baseline:{},leverage:{coverageModel:"observed-leverage-v1"},contact:{contactModel:"reachable-v1"},both:{coverageModel:"observed-leverage-v1",contactModel:"reachable-v1"}},rows=[];let parity=0,closed=0;
 for(let i=0;i<n;i++){
  const scheme=schemes[i%6],q=lab.scenario("fixed-throw:"+seed+":"+i,true),v=lab.input(q,scheme),at=[1,2,3][Math.floor(i/6)%3],job={kind:"throw-probe",release:at},out={};
  if(prior){const j={kind:"agent-snap",policy:"balanced",diagnostics:true};if(JSON.stringify(prior.calculateSimulation(v,j))!==JSON.stringify(worker.calculateSimulation(v,j)))throw Error("Default changed");parity++;}
  for(const [k,arm] of Object.entries(arms))out[k]=worker.calculateSimulation(v,{...job,...arm});
  const b=out.baseline;
  for(const r of Object.values(out)){
   if(r.contactTime!==b.contactTime||r.available!==b.available||r.release!==at)throw Error("Pocket mismatch");
   if(r.candidates.map(c=>c.receiver+":"+c.type).join()!==b.candidates.map(c=>c.receiver+":"+c.type).join())throw Error("Candidate mismatch");
   for(const c of r.candidates)if(!Number.isFinite(c.pickRisk)||c.pickRisk<0||c.pickRisk>1||!Number.isFinite(c.catchChance)||c.catchChance<0||c.catchChance>1||c.pickRisk+c.catchChance>1+1e-8||c.result==="INTERCEPTION"&&c.contact?.kind!=="pick")throw Error("Invalid flight");
  }
  if(!b.available){closed++;continue;}
  const rank=a=>a.slice().sort((x,y)=>x.pickRisk-y.pickRisk||y.catchChance-x.catchChance||x.receiver-y.receiver||x.type.localeCompare(y.type));
  const bestByReceiver=rank([...new Set(b.candidates.map(c=>c.receiver))].map(j=>rank(b.candidates.filter(c=>c.receiver===j))[0]));
  const min=bestByReceiver[0],max=bestByReceiver.at(-1),allRank=rank(b.candidates),allMin=allRank[0],allMax=allRank.at(-1),find=(r,c)=>r.candidates.find(x=>x.receiver===c.receiver&&x.type===c.type);
  rows.push({scheme,at,receiverSpread:max.pickRisk-min.pickRisk,allSpread:allMax.pickRisk-allMin.pickRisk,arms:Object.fromEntries(Object.entries(out).map(([k,r])=>[k,{all:r.candidates,low:find(r,min),high:find(r,max),allLow:find(r,allMin),allHigh:find(r,allMax)}]))});
 }
 const metrics=a=>({n:a.length,picks:a.filter(c=>c.result==="INTERCEPTION").length,completions:a.filter(c=>c.result==="COMPLETE").length,meanForecast:a.length?a.reduce((s,c)=>s+c.pickRisk,0)/a.length:null,contactOpportunities:a.reduce((s,c)=>s+c.opportunities,0)});
 const summary=a=>Object.fromEntries(Object.keys(arms).map(k=>{const rr=a.filter(r=>r.receiverSpread>=.05),aa=a.filter(r=>r.allSpread>=.05);return [k,{all:metrics(a.flatMap(r=>r.arms[k].all)),receiverLow:metrics(rr.map(r=>r.arms[k].low)),receiverHigh:metrics(rr.map(r=>r.arms[k].high)),allLow:metrics(aa.map(r=>r.arms[k].allLow)),allHigh:metrics(aa.map(r=>r.arms[k].allHigh))}]}));
 return {schema:1,seed,scenarios:n,closed,open:rows.length,defaultParity:parity,arms:summary(rows),byCoverage:Object.fromEntries(schemes.map(s=>[s,summary(rows.filter(r=>r.scheme===s))])),deploy:false,limitations:["Fixed targets and times based on baseline intended-path risk; rankings not EPA-optimal.","Paired candidates share scenario seeds; descriptive counts, not independent estimates.","Synthetic held-out scenarios; no human or NFL calibration.","No default behavior changes."]};
}
module.exports={fixedAudit};
if(require.main===module){const fs=require('node:fs'),path=require('node:path'),root=path.join(__dirname,'..'),worker=require('../engine/simulation-worker.js'),source=fs.readFileSync(path.join(root,'index.html'),'utf8'),lab=require('./diverse_physics_lab.cjs').createDiverseLab(source,worker,require('./physics_self_play.cjs').createLab);const prior=process.argv[4]?require(path.resolve(process.argv[4])):null;console.log(JSON.stringify(fixedAudit(lab,worker,prior,Number(process.argv[2]||99183),Number(process.argv[3]||18)),null,2));}
