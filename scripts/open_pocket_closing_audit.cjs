'use strict';
// Offline only. The live worker is not edited or loaded with experimental options.
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path'),Module=require('node:module');
const worker=path.resolve(__dirname,'../engine/simulation-worker.js');
const baseline=require(worker).calculateSimulation;
const anchor="const forecast=resolvePassFlight(make(),true),actual=resolvePassFlight(make());";
let source=fs.readFileSync(worker,'utf8');
assert.equal(source.split(anchor).length,2,'recheck worker instrumentation against the current resolver');
source=source.replace(anchor,`
 const forecast=resolvePassFlight(make(),true),actual=resolvePassFlight(make());
 const routeOnly=resolvePassFlight({...make(),reactions:[]});
 const geometry=(e)=>{
  if(!e.catchAttempt)return null;
  const end=Math.round(e.catchAttempt.elapsed/DT),f=e.airFrames[end],start=e.airFrames[0],r0=start.rx[i],r1=f.rx[i];
  const ds=f.cv.concat(f.ru),ds0=start.cv.concat(start.ru),closest=(list,p)=>list.map((d,j)=>[dist(d,p),j]).sort((a,b)=>a[0]-b[0]||a[1]-b[1])[0];
  const [startGap,first]=closest(ds0,r0),[endGap,last]=closest(ds,r1);
  const d0=ds0[last],d1=ds[last],fixedGap=dist(d0,r1),releaseToLast=dist(d0,r0);
  let path=0,maxSpeed=0;
  for(let k=1;k<=end;k++){
   const get=f=>last<f.cv.length?f.cv[last]:f.ru[last-f.cv.length];
   const step=dist(get(e.airFrames[k]),get(e.airFrames[k-1]));path+=step;maxSpeed=Math.max(maxSpeed,step/DT);
  }
  const reacted=e.reactions.find(x=>x.i===last);
  return {startGap,endGap,first,last,elapsed:e.catchAttempt.elapsed,path,maxSpeed,role:last>=f.cv.length?'rush':deepRole(s[5],last,f.cv.length)?'deep':'underneath',delay:reacted?.delay??null,
   defender:fixedGap-endGap,receiver:releaseToLast-fixedGap,handoff:startGap-releaseToLast};
 };
 const closingAudit={actual:geometry(actual),forecast:geometry(forecast),routeOnly:geometry(routeOnly),
  routeOnlyResult:routeOnly.result,routeOnlyContact:routeOnly.passContact??null,routeOnlyReason:routeOnly.deadReason};
`).replace('diagnostics:{pressure,releaseSeparation:', 'diagnostics:{closingAudit,pressure,releaseSeparation:');
assert(source.includes('diagnostics:{closingAudit,pressure'));
const m=new Module(worker,module);m.filename=worker;m.paths=module.paths;m._compile(source,worker);
const instrumented=m.exports.calculateSimulation;
const q=(arr,p)=>arr.length?arr.slice().sort((a,b)=>a-b)[Math.floor((arr.length-1)*p)]:null;
const view=r=>{
 const a=r.g.actual,f=r.g.forecast,t=r.g.routeOnly;
 return {day:r.day,snap:r.snap,concept:r.concept,cover:r.cover,receiver:r.receiver,type:r.type,release:r.release,
  depth:r.d.targetDepth,pressure:r.d.pressure,cause:r.d.deadReason,original:r.result,routeOnly:r.g.routeOnlyResult,a,f,t};
};
function summary(rs){
 const valid=rs.filter(r=>r.g.actual),tight=valid.filter(r=>r.g.actual.endGap<3),
  missed=tight.filter(r=>r.result==='INCOMPLETE'&&!r.offTarget&&!r.contact),
  opening=missed.filter(r=>r.g.routeOnly?.endGap>=3),
  changes=rs.filter(r=>r.result!==r.g.routeOnlyResult),counts={};
 for(const c of changes)counts[c.result+' → '+c.g.routeOnlyResult]=(counts[c.result+' → '+c.g.routeOnlyResult]||0)+1;
 const g=missed.map(r=>r.g.actual), med=k=>q(g.map(a=>a[k]),.5);
 return {choices:rs.length,complete:rs.filter(r=>r.result==='COMPLETE').length,picks:rs.filter(r=>r.result==='INTERCEPTION').length,
  directAttempts:valid.length,tightAttempts:tight.length,onTargetTightMisses:missed.length,
  tightMissesWithReaction:missed.filter(r=>r.g.actual.delay!==null&&r.g.actual.delay<r.g.actual.elapsed).length,
  nearestChanged:g.filter(a=>a.first!==a.last).length,stationaryWouldRemainTight:g.filter(a=>a.endGap+a.defender<3).length,
  medianStartGap:med('startGap'),medianEndGap:med('endGap'),medianDefenderClosure:med('defender'),medianReceiverClosure:med('receiver'),medianNearestSwitchEffect:med('handoff'),medianElapsed:med('elapsed'),
  defenderMajority:g.filter(a=>a.defender>(a.startGap-a.endGap)*.5).length,
  q95TopSpeed:q(g.map(a=>a.maxSpeed),.95),maxTopSpeed:q(g.map(a=>a.maxSpeed),1),
  routeOnlyOpensAmongTightMisses:opening.length,routeOnlyConvertsAmongTightMisses:missed.filter(r=>r.g.routeOnlyResult==='COMPLETE').length,
  routeOnlyChanges:counts,changedUnderCoverage:[...new Set(changes.map(r=>r.cover))],
  biggestClosure:missed.slice().sort((a,b)=>b.g.actual.defender/b.g.actual.elapsed-a.g.actual.defender/a.g.actual.elapsed).slice(0,2).map(view)};
}
for(const file of process.argv.slice(2)){
 const inputs=JSON.parse(fs.readFileSync(file,'utf8')),rows=[];let skipped=0,blocked=0;
 for(const x of inputs){
  if(x.calledRun||x.passStyle!=='standard'||x.scenarioInfo?.tracking||x.extended){skipped++;continue;}
  for(const release of [.82,1.19,1.55,2.07]){
   const job={kind:'throw-probe',release,diagnostics:true};
   const audit=instrumented(x,job),original=baseline(x,job);
   assert.deepEqual({...audit,candidates:audit.candidates.map(({diagnostics:{closingAudit,...d},...c})=>({...c,diagnostics:d}))},original);
   if(!audit.available){blocked++;continue;}
   for(const c of audit.candidates){
    const {closingAudit:g,...d}=c.diagnostics;
    for(const [a,b] of [[g.actual,d.actualAttempt],[g.forecast,d.forecastAttempt]])if(a){
     assert(Math.abs(a.startGap-a.endGap-a.defender-a.receiver-a.handoff)<1e-9);
     assert(Math.abs(a.endGap-b.separation)<1e-9);
    }
    const short=d.targetDepth>=0&&d.targetDepth<=18,clean=d.pressure>=2.5,open=d.releaseSeparation>=3;
    rows.push({...c,g,d,clean,short,open,release,day:x.day,snap:x.snap,concept:x.s[0],cover:x.s[5]});
   }
  }
 }
 const target=r=>r.clean&&r.short&&r.open;
 const groups={openShort:summary(rows.filter(target)),pressured:summary(rows.filter(r=>!r.clean)),
  deep:summary(rows.filter(r=>r.d.targetDepth>=30)),tightAtRelease:summary(rows.filter(r=>r.clean&&r.short&&!r.open))};
 for(const type of ['bullet','touch','lob'])groups[type]=summary(rows.filter(r=>target(r)&&r.type===type));
 for(const split of ['man','zone'])groups[split]=summary(rows.filter(r=>target(r)&&(['Cover 0 blitz','Cover 1','Cover 2 Man','Cover 1 Robber'].includes(r.cover))===(split==='man')));
 if(rows.every(r=>typeof r.day==='number')){
  groups.reference=summary(rows.filter(r=>target(r)&&r.day<=20));groups.laterDates=summary(rows.filter(r=>target(r)&&r.day>20));
 }
 console.log(JSON.stringify({file,inputs:inputs.length,choices:rows.length,skipped,blocked,groups}));
}
