'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../engine/simulation-worker.js'),'utf8');
let traced=src.replace('    if(e.captureCatchAttempt)e.catchAttempt={elapsed,reach,separation:nearest,height:z,chance};',`    if(e.captureCatchAttempt){
     const i=defenders.findIndex(p=>dist(p,receiver)===nearest),start=frames[0],origin=start.cv.concat(start.ru)[i];
     const releaseReceiver=start.rx[e.i],releaseMinimum=Math.min(...start.cv.concat(start.ru).map(p=>dist(p,releaseReceiver)));
     const startGap=dist(origin,releaseReceiver),receiverOnlyGap=dist(origin,receiver);
     e.catchAttempt={elapsed,reach,separation:nearest,height:z,chance,closing:{
      receiverContribution:startGap-receiverOnlyGap,defenderContribution:receiverOnlyGap-nearest,
      defenderDisplacement:dist(origin,defenders[i]),releaseSameDefender:startGap,releaseMinimum,arrivalDefender:i,
      reactionDelay:reactionMap.get(i)?.delay??null
     }};
    }`);
assert.notEqual(traced,src);
let m={exports:{}};new Function('module',traced)(m);const worker=m.exports,baseline={exports:{}};
new Function('module',src)(baseline);
const inputs=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
const r={throws:0,qualified:0,trace:0,contested:0,coverageShelfWithoutReaction:0,receiverContributedMore:0,defenderContributedMore:0,receiverMean:0,defenderMean:0,defenderAvgSpeed:0,examples:[]};
for(const b of inputs)for(const release of [.82,1.19,1.74]){
 const job={kind:'throw-probe',release,diagnostics:true};
 const probes=worker.calculateSimulation(b,job),control=baseline.exports.calculateSimulation(b,job);
 const strip=x=>{if(!x)return x;const {closing,...rest}=x;return rest};
 const noTrace={...probes,candidates:probes.candidates.map(p=>({...p,diagnostics:{...p.diagnostics,actualAttempt:strip(p.diagnostics.actualAttempt),forecastAttempt:strip(p.diagnostics.forecastAttempt)}}))};
 assert.deepEqual(noTrace,control);
 for(const c of probes.candidates){
  r.throws++;
  const d=c.diagnostics,x=d.actualAttempt,a=x?.closing;
  if(d.pressure<2.5||d.releaseSeparation<3||d.targetDepth<0||d.targetDepth>18||c.offTarget)continue;
  r.qualified++;
  if(!a)continue;r.trace++;
  assert(Math.abs(a.releaseSameDefender-x.separation-a.receiverContribution-a.defenderContribution)<1e-8);
  if(x.separation>=1.4)continue;
  r.contested++;r.receiverMean+=a.receiverContribution;r.defenderMean+=a.defenderContribution;
  r.defenderAvgSpeed+=a.defenderDisplacement/x.elapsed;
  r.receiverContributedMore+=a.receiverContribution>a.defenderContribution;
  r.defenderContributedMore+=a.defenderContribution>a.receiverContribution;
  r.coverageShelfWithoutReaction+=a.reactionDelay===null||a.reactionDelay>=x.elapsed;
  if(r.examples.length<4)r.examples.push({play:b.s[0],scheme:b.s[5],seed:b.seedPlay,release,receiver:c.receiver,type:c.type,depth:d.targetDepth,...x});
 }
}
if(r.contested)for(const k of ['defenderAvgSpeed','defenderMean','receiverMean'])r[k]/=r.contested;
console.log(JSON.stringify(r,null,2));
