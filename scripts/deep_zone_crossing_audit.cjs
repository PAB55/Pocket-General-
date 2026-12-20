'use strict';
const assert=require('node:assert/strict');
const {audit,stock,layouts}=require('./zone_handoff_trace_audit.cjs');
const {fixture}=require('./open_pocket_audit.cjs');
const finite=v=>Number.isFinite(v)?v:null;
const TIME=[2.55,2.95,3.35],THREAT=1;
const newStats=()=>({snaps:0,boundaryCrossings:0,direct:0,overlap:0,early:0,dropouts:0,noNewOwner:0,shortHorizon:0,newOwnerOtherThreat:0,checks:0,
 threats:0,catches:0,picks:0,cleanOpenShortCatches:0,meanNewOwnerGap:0,newOwnerGapN:0});
function input(i,seed,family){
 const x=fixture(i,seed),cover=['Cover 2','Cover 3','Cover 4'][i%3];
 x.s[0]=family;x.s[3]=42;x.s[5]=cover;x.s[7]=layouts[cover];
 const start=cover==='Cover 2'?-8:cover==='Cover 3'?-16:-7;
 x.s[6]=[[[-22,0],[-22,31]],[[start,-1.5],[start,10],...(family==='DEEP CROSS'?[[18,25]]:[[start,35]])],[[8,-1.5],[8,5],[6,6]],[[23,0],[23,36]],[[4,-5],[8,0],[18,3]]];
 x.scenarioInfo={variant:i%6,rush:4};x.mir=i%2?-1:1;x.blockRatings=Array(5).fill(.75);
 x.RECEIVERS=x.RECEIVERS.map((p,j)=>j===THREAT?[...p.slice(0,5),10.4,...p.slice(6)]:p);
 return x;
}
function trace(stats,trace){
 stats.snaps++;const rows=trace.reviews;if(!rows.length)return [];
 stats.checks+=rows.length;
 const defs=rows[0].bases.map((p,i)=>({x:p.x,i})).filter(p=>rows[0].flags[p.i]&&rows[0].eligible[p.i]).sort((a,b)=>a.x-b.x);
 if(defs.length<2)return [];
 const borders=defs.slice(1).map((d,k)=>({x:(d.x+defs[k].x)/2,left:defs[k].i,right:d.i}));
 const hits=[];
 for(const b of borders){
  for(let j=1;j<rows.length;j++){
   const prev=rows[j-1],r=rows[j],a=prev.threats[THREAT],p=r.threats[THREAT];
   const direction=Math.sign(p.x-a.x);
   if(!direction||p.z<8||a.z<8||(direction>0?!(a.x<b.x&&p.x>=b.x):!(a.x>b.x&&p.x<=b.x)))continue;
   stats.boundaryCrossings++;
   const old=direction>0?b.left:b.right,fresh=direction>0?b.right:b.left;
   const active=q=>defs.find(d=>q.active[d.i]===THREAT)?.i??null;
   const prior=active(prev),later=rows.slice(j,j+4),capture=later.findIndex(q=>active(q)===fresh);
   let record='';
   if(capture<0){
    stats.noNewOwner++;
    if(later.length<4)stats.shortHorizon++;
    if(later.length&&later.every(q=>q.active[fresh]>=0&&q.active[fresh]!==THREAT))stats.newOwnerOtherThreat++;
    record=later.length<4?'no new owner before end of sample':'no new owner in four reviews';
   }
   else if(prior===fresh){stats.early++;record='receiving zone already carrying before crossing';}
   else if(prior===old&&later.slice(0,capture).every(q=>active(q)===old)){
    stats.direct++;if(capture)stats.overlap++;
    record=capture?'retained then handed off':'immediate handoff';
   }else {stats.dropouts++;record=prior===old?'gap or third defender before handoff':'source not carrying before crossing';}
   let gap=null;
   if(capture>=0){
    const frame=later[capture],d=frame.defenders[fresh];
    gap=Math.hypot(d.x-frame.receivers[THREAT].x,d.z-frame.receivers[THREAT].z);stats.meanNewOwnerGap+=gap;stats.newOwnerGapN++;
   }
   hits.push({border:b.x,at:r.t,depth:p.z,old,fresh,prior,trace:later.map(q=>active(q)),receivingZone:later.map(q=>q.active[fresh]),record,gap:finite(gap)});
  }
 }
 return hits;
}
function run(seed,count){
 const counts={},examples=[];
 for(let i=0;i<count;i++)for(const family of ['DEEP CROSS','VERTICAL CONTROL']){
  const a=input(i,seed,family),b={...a,defensiveCoordination:'zone-handoff-v1'},key=[a.s[5],family].join(' / ');
  const g=counts[key]??={default:newStats(),joint:newStats()};
  const pa=audit.calculateSimulation(a,{kind:'assignment-trace'}),pb=audit.calculateSimulation(b,{kind:'assignment-trace'});
  assert.equal(pa.limit,pb.limit);
  if(i<3){assert.deepEqual(audit.calculateSimulation(a),stock.calculateSimulation(a));assert.deepEqual(audit.calculateSimulation(b),stock.calculateSimulation(b));}
  const ha=trace(g.default,pa),hb=trace(g.joint,pb);
  if(ha.length&&examples.length<18)examples.push({i,key,default:ha,joint:hb});
  for(const release of TIME){
   const p=stock.calculateSimulation(a,{kind:'throw-probe',release,diagnostics:true}),q=stock.calculateSimulation(b,{kind:'throw-probe',release,diagnostics:true});
   assert.equal(p.available,q.available);if(!p.available)continue;
   for(const c of p.candidates){
    if(c.receiver!==THREAT&&c.receiver!==4)continue;
    const d=q.candidates.find(r=>r.receiver===c.receiver&&r.type===c.type);
    assert(d);assert.equal(c.diagnostics.targetDepth,d.diagnostics.targetDepth);
    for(const [out,k] of [[g.default,c],[g.joint,d]]){
     if(c.receiver===THREAT){out.threats++;out.catches+=+(k.result==='COMPLETE');out.picks+=+(k.result==='INTERCEPTION');}
     else if(c.diagnostics.releaseGap>=2.2&&c.diagnostics.releaseSeparation>=3&&c.diagnostics.targetDepth<=18&&c.diagnostics.targetDepth>=0)out.cleanOpenShortCatches+=+(k.result==='COMPLETE');
    }
   }
  }
 }
 for(const g of Object.values(counts))for(const arm of Object.values(g))arm.meanNewOwnerGap=arm.newOwnerGapN?arm.meanNewOwnerGap/arm.newOwnerGapN:null;
 assert(Object.entries(counts).some(([k,v])=>k.endsWith('DEEP CROSS')&&v.default.boundaryCrossings>0),'must exercise a live deep crossing');
 return {seed,count,counts,examples};
}
module.exports={input,trace,newStats};
if(require.main===module)console.log(JSON.stringify(run(Number(process.argv[2]??550481),Number(process.argv[3]??30))));
