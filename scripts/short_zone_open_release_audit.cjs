'use strict';
// Offline follow-up to the broad observed-flight arm. The fixed release-only gate
// protects tight, pressured, and rollout throws; neither seed outcome nor contact enters.
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path'),Module=require('node:module');
const worker=path.resolve(__dirname,'../engine/simulation-worker.js');
const original=fs.readFileSync(worker,'utf8');
const baseline=require(worker).calculateSimulation;
const anchor='target=ballAt(e,Math.min(e.travel,seen+lead));v=react.speed;';
assert.equal(original.split(anchor).length,2,'recheck resolver instrumentation');
const patch=`
   if(!man()&&!deepRole(s[5],i,players.cv.length)&&!scenarioInfo?.tracking&&!deflection&&e.type!=='bullet'&&intendedDepth>=0&&intendedDepth<=18
      &&!extended&&e.pressure>=2.5&&releaseWasOpen){
    // Same reaction delay, acceleration and speed. Read two delayed positions;
    // project a short reachable step, never aim at the exact planned endpoint.
    const now=Math.max(0,elapsed-.09),before=Math.max(0,now-.08);
    const a=visibleBall(e,now).p,b=visibleBall(e,before).p,span=now-before;
    const horizon=.24;
    target=span>DT?P(cl(a.x+(a.x-b.x)*horizon/span,-26.3,26.3),cl(a.z+(a.z-b.z)*horizon/span,-s[3]-9.8,goal()+8)):a;
   }
`;
const gateAnchor='function resolvePassFlight(e,forecast=false){';
assert.equal(original.split(gateAnchor).length,2);
const gate=`function playersAtReleaseOpen(e){
 const f=frameAt(e.release);
 return f.cv.concat(f.ru).every(d=>dist(d,f.rx[e.i])>=3);
}
`;
const openReleaseSource=()=>original.replace(gateAnchor,gate+gateAnchor+'\n const releaseWasOpen=!extended&&e.pressure>=2.5&&playersAtReleaseOpen(e);').replace(anchor,anchor+patch);
module.exports={openReleaseSource};
if(require.main===module){
const m=new Module(worker,module);m.filename=worker;m.paths=module.paths;
m._compile(openReleaseSource(),worker);
const model=m.exports.calculateSimulation;
const nonMan=r=>!['Cover 0 blitz','Cover 1','Cover 2 Man','Cover 1 Robber'].includes(r.cover);
const eligible=r=>nonMan(r)&&r.type!=='bullet'&&r.d.targetDepth>=0&&r.d.targetDepth<=18;
const clean=r=>r.d.pressure>=2.5&&!r.extended;
const open=r=>r.d.releaseSeparation>=3;
const wide=r=>r.d.forecastAttempt?.separation>=4.5;
function group(rows){
 const counts={},examples=[],newPickExamples=[];
 let lost=0,gained=0,newPicks=0,oldPicks=0,geometryChanged=0,forecastChanged=0,baselineCatches=0,baselinePicks=0,netCatchMass=0,netPickMass=0;
 for(const r of rows){
  const {a,b}=r;
  baselineCatches+=+(a.result==='COMPLETE');baselinePicks+=+(a.result==='INTERCEPTION');
  geometryChanged+=+(JSON.stringify(a.diagnostics.actualAttempt)!==JSON.stringify(b.diagnostics.actualAttempt));
  forecastChanged+=+(a.pickRisk!==b.pickRisk||a.catchChance!==b.catchChance);
  netCatchMass+=b.catchChance-a.catchChance;netPickMass+=b.pickRisk-a.pickRisk;
  if(a.result===b.result)continue;
  const k=a.result+' → '+b.result;
  counts[k]=(counts[k]??0)+1;
  lost+=+(a.result==='COMPLETE');gained+=+(b.result==='COMPLETE');
  oldPicks+=+(a.result==='INTERCEPTION');newPicks+=+(b.result==='INTERCEPTION');
  const receipt={day:r.day,snap:r.snap,concept:r.concept,cover:r.cover,role:r.receiver,type:r.type,release:r.release,depth:r.d.targetDepth,
   pressure:r.d.pressure,releaseGap:r.d.releaseSeparation,forecastGap:r.d.forecastAttempt?.separation??null,
   original:a.result,changed:b.result,fromReason:r.d.deadReason,toReason:b.diagnostics.deadReason,actualGap:[r.d.actualAttempt?.separation??null,b.diagnostics.actualAttempt?.separation??null],contacts:[a.contact,b.contact]};
  if(examples.length<14)examples.push(receipt);
  if(b.result==='INTERCEPTION'&&newPickExamples.length<14)newPickExamples.push(receipt);
 }
 return {n:rows.length,baselineCatches,baselinePicks,lost,gained,newPicks,oldPicks,geometryChanged,forecastChanged,netCatchMass,netPickMass,counts,examples,newPickExamples};
}
assert(process.argv.length>=3,'provide a JSON fixture file');
for(const f of process.argv.slice(2)){
 const fixtures=JSON.parse(fs.readFileSync(f,'utf8')),rows=[];let blocked=0,parity=0;
 for(const x of fixtures)for(const release of [.82,1.19,1.55,2.07]){
  assert(!x.calledRun&&x.passStyle==='standard'&&!x.scenarioInfo?.tracking);
  const job={kind:'throw-probe',release,diagnostics:true};
  const a=baseline(x,job),b=model(x,job);
  assert.deepEqual({...a,candidates:undefined},{...b,candidates:undefined});
  assert.equal(a.candidates.length,b.candidates.length);
  if(!a.available){blocked++;continue;}
  for(const [i,u] of a.candidates.entries()){
   const v=b.candidates[i],d=u.diagnostics;
   assert.deepEqual([u.receiver,u.type,u.offTarget,d.pressure,d.releaseSeparation,d.targetDepth,d.travel,d.executionChance,d.releaseGap],
    [v.receiver,v.type,v.offTarget,v.diagnostics.pressure,v.diagnostics.releaseSeparation,v.diagnostics.targetDepth,v.diagnostics.travel,v.diagnostics.executionChance,v.diagnostics.releaseGap]);
   assert(v.catchChance>=0&&v.pickRisk>=0&&v.catchChance+v.pickRisk<=1+1e-9);
   const r={a:u,b:v,d,cover:x.s[5],concept:x.s[0],day:x.day,snap:x.snap,extended:x.extended,release,receiver:u.receiver,type:u.type};
   if(!(eligible(r)&&clean(r)&&open(r))){assert.deepEqual(u,v);parity++;}
   rows.push(r);
  }
 }
 const highPriority=r=>eligible(r)&&clean(r)&&open(r);
 const groups={
  eligible:group(rows.filter(eligible)),openShort:group(rows.filter(highPriority)),wideAtArrival:group(rows.filter(r=>highPriority(r)&&wide(r))),
  alreadyTight:group(rows.filter(r=>eligible(r)&&clean(r)&&!open(r))),pressuredOrRollout:group(rows.filter(r=>eligible(r)&&!clean(r))),
  deep:group(rows.filter(r=>r.d.targetDepth>=30)),man:group(rows.filter(r=>!nonMan(r))),bullet:group(rows.filter(r=>r.type==='bullet')),
  onTarget:group(rows.filter(r=>highPriority(r)&&!r.a.offTarget)),
  placementMiss:group(rows.filter(r=>highPriority(r)&&r.a.offTarget)),
  december:group(rows.filter(r=>highPriority(r)&&String(r.day).startsWith('2026-12-'))),
  january:group(rows.filter(r=>highPriority(r)&&String(r.day).startsWith('2027-01-')))
 };
 console.log(JSON.stringify({source:f,fixtures:fixtures.length,choices:rows.length,blocked,ineligibleExact:parity,groups}));
}
}
