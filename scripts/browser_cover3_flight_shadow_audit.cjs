'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),Module=require('node:module');
const file=require.resolve('../engine/simulation-worker.js'),raw=fs.readFileSync(file,'utf8'),stock=require(file);
const a='function buildSim(){',b='zoneMemory=zone;nextZoneReview=',c="if(job?.kind==='throw-probe'){";
for(const s of [a,b,c])assert.equal(raw.split(s).length,2);
const m=new Module(file,module);m.filename=file;m.paths=module.paths;
m._compile(raw.replace(a,'const obsTrace=[];'+a).replace(b,`
 if(job?.kind==='shadow-old-flight-trace')obsTrace.push({t:time,active:zone.slice(),rx:recognized,positions:cv.map(p=>P(p.x,p.z)),bases,flags,eligible:zoneEligible});
 `+b).replace(c,`if(job?.kind==='shadow-old-flight-trace'){buildSim();return {limit,obsTrace:obsTrace.filter(r=>r.t<limit)};}`+c),file);
const inc=(g,k)=>g[k]=(g[k]??0)+1,pre=c=>[c.receiver,c.type,c.offTarget,c.diagnostics.pressure,c.diagnostics.releaseGap,c.diagnostics.releaseSeparation,c.diagnostics.targetDepth,c.diagnostics.travel,c.diagnostics.executionChance];
const contact=v=>v.contact?v.contact.kind+' '+v.contact.defender:'none';
for(const p of process.argv.slice(2)){
 const xs=JSON.parse(fs.readFileSync(p)),groups={},examples=[],skip={};let matched=0;
 for(const x of xs){
  const shell=x.s[5],concept=x.s[0];
  if(!['Cover 3','Cover 3 Sim Pressure','Cover 4'].includes(shell)||x.calledRun||x.passStyle!=='standard'||x.scenarioInfo?.tracking){inc(skip,'out-of-scope fixture');continue;}
  assert(!x.practiceCoverThree&&!x.scenarioInfo?.practiceCoverThree&&!x.campaign);
  // The existing flight guard reads the top-level fields. Leave the scenario-level
  // practice flag unset so flood/flat-specific pre-release behavior cannot leak in.
  const changed={...x,cover3FlightPreview:true,practiceCoverThree:true};
  const t={kind:'shadow-old-flight-trace'},z=m.exports.calculateSimulation(x,t);
  assert.deepEqual(z,m.exports.calculateSimulation(changed,t));
  if(!z.obsTrace.length)continue;
  const r=z.obsTrace[0],deep=r.bases.map((v,i)=>({x:v.x,i})).filter(v=>r.flags[v.i]&&r.eligible[v.i]).sort((u,v)=>u.x-v.x);
  const boundaries=deep.slice(1).map((q,j)=>(q.x+deep[j].x)/2);
  for(const release of [1.25,1.75,2.25,2.65,3.05,3.40]){
   const job={kind:'throw-probe',release,diagnostics:true};
   const s=stock.calculateSimulation(x,job),v=stock.calculateSimulation(changed,job);
   assert.deepEqual({...s,candidates:undefined},{...v,candidates:undefined});
   if(!s.available){inc(skip,'pocket deadline');continue;}
   for(const [j,a] of s.candidates.entries()){
    const b=v.candidates[j],d=a.diagnostics;assert.deepEqual(pre(a),pre(b));matched++;
    if(shell!=='Cover 3')assert.deepEqual(a,b);
    let lane=null,crossed=false,review=null;
    for(const obs of z.obsTrace.filter(row=>row.t<=release+1e-9)){
     review=obs;const p=obs.rx[a.receiver];
     if(p.z<8){lane=null;continue;}const next=boundaries.filter(n=>p.x>=n).length;
     if(lane!==null&&lane!==next)crossed=true;lane=next;
    }
    const type=crossed?'crossed':lane===null?'not yet deep':'same third';
    const deepBall=d.targetDepth>=30,short=d.targetDepth>=0&&d.targetDepth<=18,open=d.pressure>=2.5&&d.releaseSeparation>=3;
    const genuinelyWide=open&&!a.contact&&!a.offTarget&&d.forecastAttempt?.separation>=4.5&&d.actualAttempt?.separation>=4.5;
    const buckets=['all',shell,...(short?['short']:[]),...(short&&open?['open short']:[]),
      ...(d.releaseSeparation<3?['tight release']:[]),...(genuinelyWide?['genuinely wide']:[]),
      ...(genuinelyWide&&deepBall?['genuinely wide deep']:[]),
      ...(deepBall?['deep',shell+' / deep / '+type]:[])];
    if(deepBall&&lane!==null&&!crossed&&review?.active[deep[lane].i]===a.receiver)buckets.push(shell+' / same-third owner at release');
    const diff=JSON.stringify(a)!==JSON.stringify(b),swap=contact(a)!==contact(b);
    for(const key of buckets){
     const g=groups[key]??={swaps:{},snaps:new Set(),concepts:new Set()};
     inc(g,'choices');g.snaps.add(x.day+':'+x.snap);g.concepts.add(concept);inc(g,'stock '+a.result);inc(g,'preview '+b.result);
     if(diff)inc(g,'changedReceipt');
     if(a.result!==b.result){inc(g,'outcomeChanges');inc(g,a.result+' → '+b.result);}
     if(swap){inc(g,'contactSwaps');inc(g.swaps,contact(a)+' → '+contact(b));}
    }
    if((swap||a.result!==b.result)&&examples.length<30)examples.push({day:x.day,snap:x.snap,concept,shell,type,release,receiver:a.receiver,
      pass:a.type,depth:d.targetDepth,releaseGap:d.releaseSeparation,stock:a.result,preview:b.result,
      stockContact:contact(a),previewContact:contact(b),stockGap:d.actualAttempt?.separation??null,previewGap:b.diagnostics.actualAttempt?.separation??null});
   }
  }
 }
 for(const g of Object.values(groups)){g.snaps=g.snaps.size;g.concepts=[...g.concepts].sort();}
 console.log(JSON.stringify({file:p,fixtures:xs.length,matched,skip,groups,examples}));
}
