'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),Module=require('node:module');
const filename=require.resolve('../engine/simulation-worker.js'),raw=fs.readFileSync(filename,'utf8'),stock=require(filename);
const change=(s,a,b)=>{assert.equal(s.split(a).length,2);return s.replace(a,b);};
const source=[
 ['function buildSim(){','const zoneChecks=[];\nfunction buildSim(){'],
 ['zoneMemory=zone;nextZoneReview=',`if(job?.kind==='zone-arrival-trace'){
   zoneChecks.push({t:time,active:zone.slice(),observed:recognized.map((p,i)=>isBlocker(i)?P(p.x,-100):p),
      receivers:sim[j].rx,defenders:cv.map(p=>P(p.x,p.z)),bases,flags,eligible:zoneEligible});
  }zoneMemory=zone;nextZoneReview=`],
 ["if(job?.kind==='throw-probe'){",`if(job?.kind==='zone-arrival-trace'){buildSim();return {reviews:zoneChecks.filter(r=>r.t<limit),limit};}if(job?.kind==='throw-probe'){`],
 ['actualAttempt:actual.catchAttempt??null',`auditDeep:job.auditDeep?(()=>{
   const f=actual.airFrames[0],a=actual.catchAttempt,k=a?Math.round(a.elapsed/DT):-1,last=actual.airFrames[k];
   return {release:f.cv.map(p=>dist(p,f.rx[i])),attempt:last?last.cv.map(p=>dist(p,last.rx[i])):null};
  })():null,actualAttempt:actual.catchAttempt??null`],
].reduce((s,[a,b])=>change(s,a,b),raw);
const mod=new Module(filename,module);mod.filename=filename;mod.paths=module.paths;mod._compile(source,filename);
const simulate=mod.exports.calculateSimulation,fixtures=JSON.parse(fs.readFileSync(process.argv[2])),stats={},sourceStats={},excluded={};
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),put=(o,k,v=1)=>o[k]=(o[k]??0)+v;
const q=(a,p)=>a.length?a.slice().sort((x,y)=>x-y)[Math.floor((a.length-1)*p)]:null;
const Q=a=>({n:a.length,median:q(a,.5),p10:q(a,.1),p90:q(a,.9)});
const statsAt=(key)=>stats[key]??={eligibleThrows:0,assignedAtRelease:0,sourceRoutes:new Set(),sourceSnaps:new Set(),concepts:new Set(),baseGaps:[],releaseGaps:[],attemptGaps:[],beforeClosure:[],flightClosure:[],expires:[],examples:[]};
const clean=(a,b)=>Math.abs(a-b)<1e-9;
let identical=0,releaseProbes=0;
for(const x of fixtures){
 const cover=x.s[5],label=x.s[0],snap=x.day+':'+x.snap;
 if(!['Cover 3','Cover 3 Sim Pressure','Cover 4'].includes(cover)){put(excluded,'other shell');continue;}
 if(x.calledRun||x.scenarioInfo?.tracking||x.passStyle!=='standard'){put(excluded,'not modeled standard pass');continue;}
 put(sourceStats,cover);put(sourceStats,cover+' / '+label);
 const {reviews:rows,limit}=simulate(x,{kind:'zone-arrival-trace'});
 if(!rows.length){put(excluded,'no reviews');continue;}
 const defs=rows[0].bases.map((p,i)=>({x:p.x,i})).filter(p=>rows[0].flags[p.i]&&rows[0].eligible[p.i]).sort((a,b)=>a.x-b.x);
 assert(defs.length>=2);
 const split=defs.slice(1).map((p,k)=>(p.x+defs[k].x)/2);
 const lane=x=>split.filter(v=>x>=v).length;
 for(const release of [1.25,1.75,2.25,2.65,3.05,3.40]){
  const job={kind:'throw-probe',release,diagnostics:true};
  const a=stock.calculateSimulation(x,job),b=simulate(x,{...job,auditDeep:true});
  assert.deepEqual({...b,candidates:b.candidates.map(({diagnostics:{auditDeep,...d},...v})=>({...v,diagnostics:d}))},a);releaseProbes++;
  assert.equal(a.available,release<limit);
  if(!a.available){put(excluded,'pocket deadline');continue;}
  identical+=a.candidates.length;
  const dates=rows.filter(r=>r.t<=release+1e-9);assert(dates.length);const last=dates.at(-1);
  for(const v of b.candidates){
   const i=v.receiver,d=v.diagnostics;
   if(d.targetDepth<15||last.observed[i].z<8){put(excluded,'insufficient depth');continue;}
   // A crossed third is an actual delayed observed transition between deep-enough consecutive reviews.
   let crossings=0,priorLane=null;
   for(const t of dates){
    const p=t.observed[i];
    if(p.z<8){priorLane=null;continue;}
    const here=lane(p.x);
    if(priorLane!==null&&priorLane!==here)crossings++;
    priorLane=here;
   }
   const type=crossings?'crossed':'same-third at depth';
   const geometric=defs[lane(last.observed[i].x)].i;
   const owner=defs.find(p=>last.active[p.i]===i)?.i??null;
   for(const key of [cover+' / '+type,...(cover==='Cover 3'?[cover+' / '+type+' / '+(d.targetDepth>=30?'30+ air yd':'15-30 air yd')]:[])]){
    const g=statsAt(key);g.eligibleThrows++;g.sourceRoutes.add(snap+':'+i);g.sourceSnaps.add(snap);g.concepts.add(label);put(g,v.result);
    if(owner===null){put(g,'unassignedAtRelease');continue;}
    g.assignedAtRelease++;
    if(owner!==geometric){put(g,'assignedOutsideCurrentLane');continue;}
    put(g,'assignedToCurrentLane');
    let first=null;
    for(let j=dates.length-1;j>=0&&dates[j].active[owner]===i;j--)first=dates[j];
    assert(first);
    const acquireGap=dist(first.defenders[owner],first.receivers[i]),releaseGap=d.auditDeep.release[owner];
    g.baseGaps.push(acquireGap);g.releaseGaps.push(releaseGap);g.beforeClosure.push(acquireGap-releaseGap);
    if(v.contact||v.offTarget||!d.actualAttempt){put(g,v.contact?'contactBeforeDirectAttempt':v.offTarget?'offTarget':'noDirectAttempt');continue;}
    const attemptGap=d.auditDeep.attempt[owner];
    g.attemptGaps.push(attemptGap);g.flightClosure.push(releaseGap-attemptGap);g.expires.push(release-first.t);
    if(attemptGap>=4.5)put(g,'assignedSafetyLate');
    if(d.actualAttempt.separation>=4.5)put(g,'stillWideAllDefenders');
    if(attemptGap>=4.5&&g.examples.length<6&&!g.examples.some(r=>r.snap===snap&&r.i===i)){
      g.examples.push({snap,concept:label,i,type:v.type,release,depth:d.targetDepth,acquired:first.t,acquireGap,releaseGap,attemptGap,nearest:d.actualAttempt.separation});
    }
   }
  }
 }
}
for(const s of Object.values(stats)){
 for(const key of ['baseGaps','releaseGaps','attemptGaps','beforeClosure','flightClosure','expires'])s[key]=Q(s[key]);
 for(const key of ['sourceRoutes','sourceSnaps'])s[key]=s[key].size;
 s.concepts=[...s.concepts].sort();
}
console.log(JSON.stringify({fixtures:fixtures.length,sourceStats,identical,releaseProbes,excluded,stats},null,2));
