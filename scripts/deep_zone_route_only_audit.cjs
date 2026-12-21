'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),Module=require('node:module');
const {input}=require('./deep_zone_crossing_audit.cjs');
const filename=require.resolve('../engine/simulation-worker.js'),raw=fs.readFileSync(filename,'utf8'),stock=require(filename);
const change=(s,a,b)=>{assert.equal(s.split(a).length,2);return s.replace(a,b);};
const source=[
 ['const players=capturePlayers(e.release),frames=[],speed=RECEIVERS[e.i][5],reactionMap=new Map(e.reactions.map(x=>[x.i,x]));',
  'const players=capturePlayers(e.release),frames=[],speed=RECEIVERS[e.i][5],reactionMap=new Map(e.reactions.filter(x=>!(job?.auditRouteOnly?.receiver===e.i&&job.auditRouteOnly.safety===x.i)).map(x=>[x.i,x]));'],
 ['function buildSim(){','const zoneChecks=[];\nfunction buildSim(){'],
 ['zoneMemory=zone;nextZoneReview=',`if(job?.kind==='zone-arrival-trace'){
   const threats=recognized.map((p,i)=>isBlocker(i)?P(p.x,-100):p);
   zoneChecks.push({t:time,active:zone.slice(),threats,receivers:sim[j].rx,defenders:cv.map(p=>P(p.x,p.z)),bases,flags,eligible:zoneEligible});
  }zoneMemory=zone;nextZoneReview=`],
 ["if(job?.kind==='throw-probe'){",`if(job?.kind==='zone-arrival-trace'){
   buildSim();return {reviews:zoneChecks.filter(r=>r.t<limit),limit};
  }if(job?.kind==='throw-probe'){`],
 ['actualAttempt:actual.catchAttempt??null',`auditFlight:job.auditFlight?(() => {
   const k=job.auditFlight.safety;
   const f=actual.airFrames;
   const first=f[0],j=actual.catchAttempt?Math.round(actual.catchAttempt.elapsed/DT):null;
   const last=j===null?null:f[j],c=last?.rx[i];
   const fixed=job.auditRouteOnly?.sampleByType?.[actual.type];
   const sample=Number.isFinite(fixed)?f[Math.round(fixed/DT)]:null;
   const reaction=actual.reactions.find(x=>x.i===k);

   return {releaseSafety:dist(first.cv[k],first.rx[i]),
     attemptSafety:last?dist(last.cv[k],c):null,
     atBaselineTime:sample?dist(sample.cv[k],sample.rx[i]):null,
     selected:!!reaction,earlyGap:f[18]?dist(f[18].cv[k],f[18].rx[i]):null,reactBeforeAttempt:!!(reaction&&actual.catchAttempt&&reaction.delay<actual.catchAttempt.elapsed),

     nearestAtAttempt:last?last.cv.concat(last.ru).reduce((j,d,k,p)=>dist(d,c)<dist(p[j],c)?k:j,0):null};
  })():null,actualAttempt:actual.catchAttempt??null`],
].reduce((s,[a,b])=>change(s,a,b),raw);
const mod=new Module(filename,module);mod.filename=filename;mod.paths=module.paths;mod._compile(source,filename);
const calculate=mod.exports.calculateSimulation,seed=Number(process.argv[2]??630751),count=Number(process.argv[3]??48),results={};
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const add=(g,k,n=1)=>g[k]=(g[k]??0)+n;
const q=(arr,p)=>arr.length?arr.slice().sort((a,b)=>a-b)[Math.floor((arr.length-1)*p)]:null;
const plain=r=>({...r,candidates:r.candidates.map(({diagnostics:{auditFlight,...d},...v})=>({...v,diagnostics:d}))});
const plainOne=({diagnostics:{auditFlight,...d},...v})=>({...v,diagnostics:d});
const pair=(g,base,alt,startGap)=>{
 const b=base.diagnostics,a=alt.diagnostics,x=b.auditFlight,y=a.auditFlight;
 add(g,'choices');
 if(base.result!==alt.result)add(g,base.result+' → '+alt.result);
 const sameAt=y.atBaselineTime;
 if(!base.contact&&!b.actualAttempt)add(g,'baselineNoAttempt');
 if(!alt.contact&&!a.actualAttempt)add(g,'routeOnlyNoAttempt');
 if(base.contact||alt.contact||base.offTarget||alt.offTarget||!b.actualAttempt||!a.actualAttempt)return;
 add(g,'pairedOnTargetDirect');
 if(x.reactBeforeAttempt)add(g,'reactedBeforeAttempt');
 if(x.selected)add(g,'wasSelected');
 (g.assignToRelease??=[]).push(startGap-x.releaseSafety);
 (g.defaultInFlight??=[]).push(x.attemptSafety-x.releaseSafety);
 (g.routeOnlyInFlight??=[]).push(y.attemptSafety-y.releaseSafety);
 if(Number.isFinite(sameAt)){
  (g.fixedTimeDelta??=[]).push(sameAt-x.attemptSafety);
  if(sameAt>x.attemptSafety+.10)add(g,'routeOnlyFartherAtBaselineTime');
  if(sameAt<x.attemptSafety-.10)add(g,'routeOnlyCloserAtBaselineTime');
 }
 if(Number.isFinite(x.earlyGap)&&Number.isFinite(y.earlyGap)){
  (g.earlyDelta??=[]).push(y.earlyGap-x.earlyGap);
 }
};
for(const shell of ['Cover 3','Cover 4'])for(let j=0;j<count;j++){
 const four=shell==='Cover 4',x=input(j*3+(four?2:1),seed,'DEEP CROSS'),threat=1;
 const d=[9,11,13][j%3],start=(four?-7:-15)+(j%3-1)*1.5,dest=four?12:18;
 x.mir=j%2?1:-1;x.s[4]=[4.5,5.0,5.5][(j>>1)%3];x.s[3]=[35,45,55][(j>>1)%3];
 x.scenarioInfo.variant=(j>>1)%6;x.s[6][1]=[[start,-1.5],[start,d],[dest,d+11]];
 for(const arm of ['cross','vertical control']){
  const z=structuredClone(x),g=results[shell+' / '+arm]??={drops:[],acquisitionGaps:[],releaseGaps:[],arrivalGaps:[],openFlat:{},examples:[],experiment:{all:{},late:{},near:{}}};
  if(arm==='vertical control')z.s[6][1][2]=[start,d+20];
  const {reviews:rows,limit}=calculate(z,{kind:'zone-arrival-trace'});assert(rows.length);
  add(g,'snaps');const defs=rows[0].bases.map((p,i)=>({x:p.x,i})).filter(p=>rows[0].flags[p.i]&&rows[0].eligible[p.i]).sort((a,b)=>a.x-b.x);
  const bounds=defs.slice(1).map((d,k)=>({x:(d.x+defs[k].x)/2,left:defs[k].i,right:d.i}));
  const crosses=[];
  for(const b of bounds){
   for(let k=1;k<rows.length;k++){
    const a=rows[k-1].threats[threat],p=rows[k].threats[threat],dir=Math.sign(p.x-a.x);
    if(!dir||p.z<8||a.z<8||(dir>0?!(a.x<b.x&&p.x>=b.x):!(a.x>b.x&&p.x<=b.x)))continue;
    const fresh=dir>0?b.right:b.left;
    crosses.push({k,fresh});
   }
  }
  add(g,'crossings',crosses.length);
  // One first crossing per play prevents duplicate assignment evidence.
  const c=crosses.sort((a,b)=>a.k-b.k)[0],fallback=defs[0].i;
  const contact=c?rows.findIndex((r,index)=>index>=c.k&&index<c.k+4&&r.active[c.fresh]===threat):-1;
  const fresh=c?.fresh??fallback;
  let adopt=null;
  if(c){
   add(g,'firstCrossingPlays');
   const full=rows.length>=c.k+4;if(full)add(g,'fullHorizon');
   if(contact<0)add(g,full?'fullNoAssignment':'truncatedNoAssignment');
   else{
    for(let k=contact;k>=0&&rows[k].active[fresh]===threat;k--)adopt=rows[k];
    add(g,'assigned');g.acquisitionGaps.push(dist(adopt.defenders[fresh],adopt.receivers[threat]));
   }
  }
  for(const release of [2.10,2.55,3,3.45,3.9,4.35]){
   const job={kind:'throw-probe',release,diagnostics:true};
   const a=stock.calculateSimulation(z,job),b=calculate(z,{...job,auditFlight:{safety:fresh}});
   assert.deepEqual(plain(b),a);
   if(!a.available)continue;
   const currentReview=rows.findLast(r=>r.t<=release+1e-9);
   const apply=shell==='Cover 3'&&arm==='cross'&&adopt&&adopt.t<=release+1e-9&&currentReview.active[fresh]===threat;
   const sampleByType=Object.fromEntries(b.candidates.filter(v=>v.receiver===threat).map(v=>[v.type,v.diagnostics.actualAttempt?.elapsed??null]));
   const alt=calculate(z,{...job,auditFlight:{safety:fresh},auditRouteOnly:{receiver:apply?threat:-1,safety:fresh,sampleByType}});
   assert.equal(alt.candidates.length,b.candidates.length);
   for(const [i,v] of b.candidates.entries()){
    const candidate=alt.candidates[i];assert(candidate);
    if(!apply||v.receiver!==threat){assert.deepEqual(plainOne(v),plainOne(candidate));add(g,'exactControls');continue;}
    assert.deepEqual([v.receiver,v.type,v.offTarget,v.diagnostics.pressure,v.diagnostics.targetDepth,v.diagnostics.travel,v.diagnostics.releaseSeparation,v.diagnostics.auditFlight.releaseSafety],
       [candidate.receiver,candidate.type,candidate.offTarget,candidate.diagnostics.pressure,candidate.diagnostics.targetDepth,candidate.diagnostics.travel,candidate.diagnostics.releaseSeparation,candidate.diagnostics.auditFlight.releaseSafety]);
    const acquisitionGap=dist(adopt.defenders[fresh],adopt.receivers[threat]);
    pair(g.experiment.all,v,candidate,acquisitionGap);
    if(v.diagnostics.auditFlight.attemptSafety!==null)pair(g.experiment[v.diagnostics.auditFlight.attemptSafety>=4.5?'late':'near'],v,candidate,acquisitionGap);
   }
   for(const v of b.candidates.filter(r=>r.receiver===threat||r.receiver===4)){
    add(g,'matchedChoices');const d=v.diagnostics;
    if(v.receiver===4){
     if(d.targetDepth>=0&&d.targetDepth<=18&&d.releaseSeparation>=3&&d.pressure>=2.5){add(g.openFlat,'throws');add(g.openFlat,v.result);}
     continue;
    }
    if(!adopt||adopt.t>release+1e-9||currentReview.active[fresh]!==threat)continue;
    add(g,'assignedAtReleaseChoices');
    if(v.contact){add(g,'passContacts');continue;}
    if(!d.actualAttempt){add(g,'noDirectAttempt');continue;}
    if(v.offTarget){add(g,'offTargetAttempts');continue;}
    const f=d.auditFlight,nearest=d.actualAttempt.separation;
    g.releaseGaps.push(f.releaseSafety);g.arrivalGaps.push(f.attemptSafety);g.drops.push(f.releaseSafety-f.attemptSafety);
    if(f.nearestAtAttempt===fresh)add(g,'assignedSafetyActuallyNearest');
    if(f.attemptSafety>=4.5)add(g,nearest>=4.5?'stillWideAllDefenders':'assignedLateOtherCloser');
    else add(g,'assignedSafetyArrivedWithin45');
    if(g.examples.length<4&&f.attemptSafety>=4.5&&nearest>=4.5){
     g.examples.push({j,mirror:z.mir,release,type:v.type,adopted:adopt.t,releaseGap:f.releaseSafety,arrivalGap:f.attemptSafety,nearest,result:v.result});
    }
   }
  }
 }
}
for(const [key,g] of Object.entries(results)){
 assert(g.matchedChoices>0&&g.openFlat.throws>0);
 if(key.endsWith('/ cross'))assert(g.assignedAtReleaseChoices>0&&g.arrivalGaps.length>0&&g.fullHorizon>0);
 else assert.equal(g.crossings,0);
 if(key==='Cover 3 / cross')assert(g.experiment.late.pairedOnTargetDirect>0&&g.experiment.near.pairedOnTargetDirect>0);
 for(const e of Object.values(g.experiment))for(const k of ['assignToRelease','defaultInFlight','routeOnlyInFlight','fixedTimeDelta','earlyDelta'])if(e[k]){
  const a=e[k];e[k]={n:a.length,median:q(a,.5),p10:q(a,.1),p90:q(a,.9)};
 }
 g.onTargetDirectAttempts=g.arrivalGaps.length;
 for(const field of ['drops','acquisitionGaps','releaseGaps','arrivalGaps']){
  const a=g[field];g[field]=a.length?{n:a.length,median:q(a,.5),p10:q(a,.1),p90:q(a,.9)}:null;
 }
}
console.log(JSON.stringify({seed,count,results},null,2));
