'use strict';
const assert=require('node:assert/strict');
const {audit,stock}=require('./zone_handoff_trace_audit.cjs');
const {input,trace,newStats}=require('./deep_zone_crossing_audit.cjs');
const seed=Number(process.argv[2]??593803),count=Number(process.argv[3]??80);
const results={};
function put(g,k,v=1){g[k]=(g[k]??0)+v}
for(const cover of ['Cover 3','Cover 4'])for(let j=0;j<count;j++){
 const isFour=cover==='Cover 4',orig=input(j*3+(isFour?2:1),seed,'DEEP CROSS');
 orig.mir=j%2?1:-1;
 orig.s[3]=[35,42,54,64][(j>>1)%4];
 orig.scenarioInfo.variant=(j>>1)%6; const d=[10,13,16][j%3],dest=[14,18,21][(j>>1)%3],start=[-16,-14,-11][j%3]+(isFour?6:0);
 orig.s[6][1]=[[start,-1.5],[start,d],[dest,d+14]];
 const arms=['cross','clear next zone','vertical'].map((arm,idx)=>{
   const x=structuredClone(orig);
   if(idx===1)x.s[6][3]=[[23,0],[23,4],[18,5]];
   if(idx===2)x.s[6][1]=[[start,-1.5],[start,d],[start,d+24]];
   return {arm,x};
 });
 for(const {arm,x} of arms){
  const y={...x,defensiveCoordination:'zone-handoff-v1'};
  const a=audit.calculateSimulation(x,{kind:'assignment-trace'}),b=audit.calculateSimulation(y,{kind:'assignment-trace'});
  assert.equal(a.limit,b.limit);
  const xtrace=trace(newStats(),a),ytrace=trace(newStats(),b),g=results[cover+' / '+arm]??={};
  if(j<2){assert.deepEqual(audit.calculateSimulation(x),stock.calculateSimulation(x));assert.deepEqual(audit.calculateSimulation(y),stock.calculateSimulation(y));}
  put(g,'snaps');put(g,'crossing',xtrace.length);put(g,'changedCrossingTrace',+(JSON.stringify(xtrace)!==JSON.stringify(ytrace)));
  for(const t of xtrace){
   put(g,t.record);
   const k=t.gap==null?'noAssignment':t.gap>=4.5?'wideGap':'nearerGap';put(g,k);
   if(t.gap!=null){put(g,'gapSum',t.gap);put(g,'gapN');}
   if(t.trace.length===4)put(g,'fullHorizon');
  }
  for(const release of [2,2.45,2.9,3.35]){
   const p=stock.calculateSimulation(x,{kind:'throw-probe',release,diagnostics:true}),q=stock.calculateSimulation(y,{kind:'throw-probe',release,diagnostics:true});
   assert.equal(p.available,q.available);if(!p.available){put(g,'blockedReleases');continue;}
   for(const c of p.candidates.filter(v=>v.receiver===1||v.receiver===4)){
    const v=q.candidates.find(v=>v.receiver===c.receiver&&v.type===c.type);assert(v);
    assert.deepEqual([c.receiver,c.type,c.offTarget,c.diagnostics.targetDepth,c.diagnostics.travel,c.diagnostics.pressure],[v.receiver,v.type,v.offTarget,v.diagnostics.targetDepth,v.diagnostics.travel,v.diagnostics.pressure]);
    const short=c.diagnostics.targetDepth>=0&&c.diagnostics.targetDepth<=18, open=short&&c.diagnostics.pressure>=2.5&&c.diagnostics.releaseSeparation>=3;
    put(g,'matchedChoices');
    if(open)put(g,'cleanOpenShort');
    if(c.result!==v.result){put(g,'outcomeChanges');put(g,c.result+' → '+v.result);if(open)put(g,'cleanOpenShortChanges');}
    if(Math.abs(c.catchChance-v.catchChance)>1e-9||Math.abs(c.pickRisk-v.pickRisk)>1e-9)put(g,'forecastChanges');
   }
  }
 }
}
for(const v of Object.values(results)){v.meanAcquisitionGap=v.gapN?v.gapSum/v.gapN:null;delete v.gapSum;}
for(const cover of ['Cover 3','Cover 4']){
 assert(results[cover+' / cross'].crossing>0);
 assert.equal(results[cover+' / vertical'].crossing,0);
}
console.log(JSON.stringify({seed,count,results},null,2));
