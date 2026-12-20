'use strict';
const assert=require('node:assert/strict');
const {audit,stock}=require('./zone_handoff_trace_audit.cjs');
const {input,trace,newStats}=require('./deep_zone_crossing_audit.cjs');
const slots=[1,4],releases=[2.55,2.95,3.35],count=20;
const n=()=>({pairs:0,matchedTime:0,catches:[0,0],picks:[0,0],risk:[0,0],chance:[0,0],gap:[0,0],bothGaps:0,bothOpenAtRelease:0});
const tally=(r,x,y)=>{
 r.pairs++;
 r.matchedTime+=+(x.diagnostics.travel===y.diagnostics.travel);
 r.bothOpenAtRelease+=+(x.diagnostics.releaseSeparation>=3&&y.diagnostics.releaseSeparation>=3);
 for(const [k,c] of [x,y].entries()){
  r.catches[k]+=+(c.result==='COMPLETE');
  r.picks[k]+=+(c.result==='INTERCEPTION');
  r.risk[k]+=c.pickRisk;r.chance[k]+=c.catchChance;
 }
 if([x,y].every(c=>Number.isFinite(c.diagnostics.forecastCatchSeparation))){
  r.bothGaps++;
  for(const [k,c] of [x,y].entries())r.gap[k]+=c.diagnostics.forecastCatchSeparation;
 }
};
function run(seed){
 const traces={jointDepthChanges:0,jointAssignmentChanges:0,jointCapture:[0,0],bothCross:[0,0],fullBoth:[0,0],
  capture:[0,0],fullCapture:[0,0],outsideOnly:[0,0],oneCross:[0,0],sumGap:[0,0],bothCapture:0};
 const throws={cross:n(),flat:n()},types={},excluded=[0,0,0],examples=[];
 for(let j=0;j<count;j++){
  const a=input(3*j,seed,'DEEP CROSS'),b=structuredClone(a);
  b.s[6][3]=[[23,0],[23,4],[18,5]];
  assert.deepEqual(a.s[6].filter((_,i)=>i!==3),b.s[6].filter((_,i)=>i!==3));
  const checks=[a,b].map(x=>[x,{...x,defensiveCoordination:'zone-handoff-v1'}].map(p=>audit.calculateSimulation(p,{kind:'assignment-trace'})));
  const h=checks.map(([p,q],k)=>{
   const l=trace(newStats(),p),r=trace(newStats(),q);
   if(p.limit!==q.limit)traces.jointDepthChanges++;
   if(r.some(t=>t.gap!==null))traces.jointCapture[k]++;
   if(JSON.stringify(l)!==JSON.stringify(r))traces.jointAssignmentChanges++;
   assert(l.length<=1);
   return l[0]??null;
  });
  if(h.every(Boolean)){
   const full=h.every(t=>t.trace.length===4);
   traces.bothCross[a.mir===1?0:1]++;
   if(full)traces.fullBoth[a.mir===1?0:1]++;
   if(h.every(t=>t.gap!==null))traces.bothCapture++;
   for(const [k,t] of h.entries()){
    if(t.gap!==null){
     traces.capture[k]++;
     if(full)traces.fullCapture[k]++;
     traces.sumGap[k]+=t.gap;
    }
    if(t.receivingZone.every(i=>i===3))traces.outsideOnly[k]++;
   }
   if(h[0].gap===null&&h[1].gap!==null&&examples.length<2)examples.push({j,mirror:a.mir,vertical:h[0],shallow:h[1]});
  }else for(const [k,t] of h.entries())if(t)traces.oneCross[k]++;
  if(j<2)for(const x of [a,b])assert.deepEqual(audit.calculateSimulation(x),stock.calculateSimulation(x));
  for(const release of releases){
   const job={kind:'throw-probe',release,diagnostics:true};
   const [p,q]=[a,b].map(x=>stock.calculateSimulation(x,job));
   if(!p.available||!q.available){excluded[!p.available?(!q.available?0:1):2]++;continue;}
   for(const x of p.candidates.filter(c=>slots.includes(c.receiver))){
    const y=q.candidates.find(c=>c.receiver===x.receiver&&c.type===x.type);assert(y);
    assert.equal(x.diagnostics.targetDepth,y.diagnostics.targetDepth);
    const key=x.receiver===1?'cross':'flat';
    tally(throws[key],x,y);
    tally(types[key+' '+x.type]??=n(),x,y);
   }
  }
 }
 assert(traces.bothCross.every(x=>x>0),'no paired deep crossings for one orientation');
 assert(throws.cross.pairs>0&&throws.flat.pairs>0);
 const round=x=>Math.round(x*1000)/1000;
 for(const m of [...Object.values(throws),...Object.values(types)])for(const k of ['risk','chance','gap']){
  const d=k==='gap'?m.bothGaps:m.pairs;
  m[k]=m[k].map(x=>d?round(x/d):null);
 }
 traces.meanAcquisitionGap=traces.sumGap.map((x,i)=>traces.capture[i]?round(x/traces.capture[i]):null);
 delete traces.sumGap;
 return {seed,count,traces,throws,types,excluded,examples};
}
for(const seed of (process.argv.length>2?process.argv.slice(2).map(Number):[550481,816273,939457]))console.log(JSON.stringify(run(seed)));
