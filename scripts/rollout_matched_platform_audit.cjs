'use strict';
// Diagnostic only: no modified worker is exported or served.
const fs=require('node:fs'),path=require('node:path'),Module=require('node:module'),assert=require('node:assert/strict');
const name=require.resolve('../engine/simulation-worker.js'),raw=fs.readFileSync(name,'utf8');
const needle='diagnostics:{pressure,releaseSeparation:';
assert.equal(raw.split(needle).length,2);
const instrumented=new Module(name,module);
instrumented.filename=name;instrumented.paths=Module._nodeModulePaths(path.dirname(name));
instrumented._compile(raw.replace(needle,'diagnostics:{moving:releaseMovement(at),pressure,releaseSeparation:'),name);
const worker=instrumented.exports,regular=require(name);
const thresholds={releaseGap:.50,depth:1.5,separation:.75};
function collect(cases){
 const groups={},counts={attempted:0,closedBeforeCommand:0,bothLive:0,onlyPocketLive:0,onlyRolloutLive:0,neitherLive:0};let parity=0;
 const add=(k,r)=>(groups[k]??=[]).push(r);
 for(const x of cases){
  if(x.calledRun||x.passStyle!=='standard'||x.scenarioInfo?.tracking||x.extended)continue;
  for(const ex of [1.10,1.55])for(const delay of [.25,.55]){
   const side=(Math.floor(x.snap/4)+(Number.isInteger(x.day)?x.day:0))%2===0?1:-1,release=+(ex+delay).toFixed(2),job={kind:'throw-probe',release,diagnostics:true};
   const roll={...x,extended:true,ex,side,scenarioInfo:{...x.scenarioInfo,playerRollout:true}};
   const p=worker.calculateSimulation(x,job);
   counts.attempted++;
   if(p.limit<=ex){counts.closedBeforeCommand++;continue;}
   const a=worker.calculateSimulation(roll,job);
   if(parity<4){
    for(const [input,output] of [[x,p],[roll,a]]){
     assert.deepEqual({...output,candidates:output.candidates.map(c=>{const {moving,...diagnostics}=c.diagnostics;return {...c,diagnostics}})},regular.calculateSimulation(input,job));
    }
    parity++;
   }
   counts[p.available?a.available?'bothLive':'onlyPocketLive':a.available?'onlyRolloutLive':'neitherLive']++;
   if(!p.available||!a.available)continue;
   const options=new Map(a.candidates.map(c=>[c.receiver+':'+c.type,c]));
   for(const q of p.candidates){
    const r=options.get(q.receiver+':'+q.type);if(!r)continue;
    const d=q.diagnostics,e=r.diagnostics;
    assert.equal(d.moving,0);assert(e.moving>=0&&e.moving<=1);
    const row={day:x.day,snap:x.snap,concept:x.s[0],shell:x.s[5],side,ex,delay,receiver:q.receiver,type:q.type,p:q,r};
    add('all paired',row);
    if(d.releaseGap<2.2&&e.releaseGap>=2.2)add('rollout cleared pressure',row);
    if(d.releaseGap>=2.2&&e.releaseGap<2.2)add('rollout moved into pressure',row);
    const matched=Math.abs(e.releaseGap-d.releaseGap)<=thresholds.releaseGap&&Math.abs(e.releaseSeparation-d.releaseSeparation)<=thresholds.separation&&Math.abs(e.targetDepth-d.targetDepth)<=thresholds.depth;
    if(!matched)continue;
    add('matched release geometry',row);
    if(d.releaseGap>=2.2&&e.releaseGap>=2.2&&d.releaseSeparation>=3&&e.releaseSeparation>=3&&[d,e].every(d=>d.targetDepth>=0&&d.targetDepth<=18)){
     add('matched clean open short',row);
     if([d,e].every(d=>d.forecastAttempt?.separation>=4.5))add('matched clean open short and wide at nominal arrival',row);
    }
    if([d,e].every(d=>d.releaseGap<2.2))add('matched pressure',row);
    if([d,e].every(d=>d.releaseSeparation<3))add('matched tight',row);
    if([d,e].every(d=>d.targetDepth>=22))add('matched deep',row);
   }
  }
 }
 const changedOpenPicks=(groups['matched clean open short']??[]).filter(row=>row.r.result==='INTERCEPTION'&&row.p.result!=='INTERCEPTION').slice(0,12).map(({p,r,...rest})=>({...rest,
  pocket:{result:p.result,offTarget:p.offTarget,nominalGap:p.diagnostics.forecastAttempt?.separation??null},
  rollout:{offTarget:r.offTarget,nominalGap:r.diagnostics.forecastAttempt?.separation??null,nominalRisk:r.pickRisk}}));
 return {thresholds,parity,counts,changedOpenPicks,groups:Object.fromEntries(Object.entries(groups).map(([k,rs])=>[k,summarize(rs)]))};
}
function summarize(rs){
 const frac=(f)=>rs.reduce((s,r)=>s+f(r),0)/rs.length;
 const metric=(fn)=>Object.fromEntries(['p','r'].map(k=>[k,frac(row=>fn(row[k]))]));
 const paired=(outcome)=>{
  const yes=(c)=>c.result===outcome;
  return {gained:rs.filter(x=>!yes(x.p)&&yes(x.r)).length,lost:rs.filter(x=>yes(x.p)&&!yes(x.r)).length};
 };
 return {n:rs.length,snaps:new Set(rs.map(r=>r.day+':'+r.snap)).size,
  moving:frac(x=>x.r.diagnostics.moving),effectiveRusherGap:metric(c=>c.diagnostics.releaseGap),
  executionChance:metric(c=>c.diagnostics.executionChance),offTarget:metric(c=>+c.offTarget),
  catchForecast:metric(c=>c.catchChance),catch:metric(c=>+(c.result==='COMPLETE')),
  pick:metric(c=>+(c.result==='INTERCEPTION')),offTargetPicks:Object.fromEntries(['p','r'].map(k=>[k,rs.filter(row=>row[k].offTarget&&row[k].result==='INTERCEPTION').length])),
  catchPairs:paired('COMPLETE'),pickPairs:paired('INTERCEPTION')};
}
if(require.main===module){
 for(const f of process.argv.slice(2))console.log(JSON.stringify({file:f,...collect(JSON.parse(fs.readFileSync(f,'utf8')))}));
}
