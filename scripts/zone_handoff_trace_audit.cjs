'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),Module=require('node:module');
const filename=require.resolve('../engine/simulation-worker.js'),raw=fs.readFileSync(filename,'utf8'),stock=require(filename);
const review='zoneMemory=zone;nextZoneReview=';
const output='if(job?.kind===\'throw-probe\'){';
assert.equal(raw.split(review).length,2);assert.equal(raw.split(output).length,2);
const shim=new Module(filename,module);shim.filename=filename;shim.paths=Module._nodeModulePaths(path.dirname(filename));
shim._compile(raw.replace(review,`if(job?.kind==='assignment-trace'&&time<=3.5){
  const threats=recognized.map((p,i)=>isBlocker(i)?P(p.x,-100):p);
  zoneChecks.push({t:time,active:zone.slice(),threats,receivers:sim[j].rx,defenders:cv.map(p=>P(p.x,p.z)),bases,flags,eligible:zoneEligible});
 }zoneMemory=zone;nextZoneReview=`).replace('function buildSim(){','const zoneChecks=[];\nfunction buildSim(){').replace(output,`if(job?.kind==='assignment-trace'){buildSim();return {reviews:zoneChecks.filter(r=>r.t<limit),limit};}\n `+output),filename);
const audit=shim.exports,{fixture}=require('./open_pocket_audit.cjs');
const layouts={
 'Cover 2':[[-20,6],[-9,9],[0,10],[9,9],[20,6],[-13,24],[13,24]],
 'Cover 3':[[-19,7],[-8,9],[8,9],[19,7],[-18,24],[0,26],[18,24]],
 'Cover 4':[[-18,8],[0,9],[18,8],[-20,23],[-7,25],[7,25],[20,23]],
 'Tampa 2':[[-20,6],[-9,9],[0,10],[9,9],[20,6],[-13,24],[13,24]],
 'Cover 1 Robber':[[-20,6],[-9,9],[0,10],[9,9],[20,6],[0,12],[0,24]]
};
function make(i,seed){
 const x=fixture(i,seed),shell=Object.keys(layouts)[i%5],family=['CROSS','MESH','FLOOD','VERTICALS'][Math.floor(i/5)%4];
 const calls={
  CROSS:[[[-23,0],[-23,30]],[[-10,-1.5],[-10,6],[16,9]],[[8,-1.5],[10,5],[10,13]],[[23,0],[23,30]],[[4,-5],[3,0],[12,2]]],
  MESH:[[[-23,0],[-23,30]],[[-10,-1.5],[-10,4],[18,5]],[[8,-1.5],[8,5],[-18,6]],[[23,0],[23,30]],[[4,-5],[4,1],[17,3]]],
  FLOOD:[[[-23,0],[-23,20]],[[-10,-1.5],[-10,11],[8,13]],[[8,-1.5],[8,11],[23,15]],[[23,0],[23,35]],[[4,-5],[4,0],[22,3]]],
  VERTICALS:[[[-23,0],[-23,39]],[[-10,-1.5],[-10,30]],[[8,-1.5],[8,32]],[[23,0],[23,40]],[[4,-5],[4,1],[13,2]]]
 };
 x.s[0]=family;x.s[5]=shell;x.s[6]=calls[family];x.s[7]=layouts[shell];x.s[3]=35+(i%4)*5;
 x.scenarioInfo={variant:i%6,rush:4};x.mir=i%2===0?1:-1;
 if(i%3===0)x.protection.extra=1;
 return x;
}
function accumulate(out,trace){
 const rev=trace.reviews;
 for(const [j,row] of rev.entries()){
  out.reviews++;
  const {active,eligible,flags,bases,threats}=row,last=rev[j-1]?.active;
  for(let i=0;i<active.length;i++){if(!eligible[i])assert.equal(active[i],-1);}
  for(const deep of [false,true]){
   const defenders=bases.map((b,i)=>({b,i})).filter(a=>flags[a.i]===deep&&eligible[a.i]).sort((a,b)=>a.b.x-b.b.x||a.i-b.i);
   const ids=defenders.map(a=>active[a.i]).filter(i=>i>=0);assert.equal(ids.length,new Set(ids).size);
   for(const [k,{b,i}] of defenders.entries()){
    const left=k?(b.x+defenders[k-1].b.x)/2:-26.5,right=k+1<defenders.length?(b.x+defenders[k+1].b.x)/2:26.5;
    const target=active[i],legal=(p,n)=>{const carry=last?.[i]===n,overlap=carry?3.2:1.4;return p.z>=-12&&p.x>=left-overlap&&p.x<=right+overlap&&Math.abs(p.x-b.x)<=(deep?19:17)&&(deep?p.z>=(carry?5.5:8):p.z<=(carry?23:19));};
    if(target>=0){assert(legal(threats[target],target),'assignment outside existing rule');out.assignments++;}
    else if(threats.some((p,n)=>legal(p,n)&&!ids.includes(n))){out.vacantWithUnassigned++;if(deep)out.deepVacantWithUnassigned++;}
    if(!last)continue;
    for(const id of ids){
     if(active[i]!==id||last[i]===id)continue;
     const prior=defenders.find(({i})=>last[i]===id);
     if(prior){out.handoffs++;if(deep)out.deepHandoffs++;}
    }
   }
   if(last){
    for(const {i} of defenders){
     const id=last[i];if(id<0||ids.includes(id))continue;
     const next=rev[j+1]?.active;
     if(next&&defenders.some(({i})=>next[i]===id)){out.oneReviewGaps++;if(deep)out.deepOneReviewGaps++;}
    }
   }
  }
 }
}
module.exports={audit,stock,accumulate,layouts,make};
if(require.main===module){
const seed=Number(process.argv[2]??603251),n=Number(process.argv[3]??80),scopes={},examples=[],outcomes={};
const empty=()=>({reviews:0,assignments:0,vacantWithUnassigned:0,deepVacantWithUnassigned:0,handoffs:0,deepHandoffs:0,oneReviewGaps:0,deepOneReviewGaps:0});
for(let i=0;i<n;i++){
 const x=make(i,seed),v={...x,defensiveCoordination:'zone-handoff-v1'};
 const a=audit.calculateSimulation(x,{kind:'assignment-trace'}),b=audit.calculateSimulation(v,{kind:'assignment-trace'});
 if(i<5){
  assert.deepEqual(audit.calculateSimulation(x),stock.calculateSimulation(x));
  assert.deepEqual(audit.calculateSimulation(v),stock.calculateSimulation(v));
 }
 const pa=empty(),pb=empty();accumulate(pa,a);accumulate(pb,b);
 for(const k of ['all',x.s[5],x.s[0]]){
  const group=scopes[k]??={plain:empty(),joint:empty()};
  for(const field of Object.keys(pa)){group.plain[field]+=pa[field];group.joint[field]+=pb[field];}
 }
 if(process.env.ZONE_THROW_MATRIX==='1'&&(x.s[0]==='MESH'||i%4===0)){
  const groups=['all',x.s[5]+'/'+x.s[0]];
  for(const release of [1.35,1.90,2.45]){
   const job={kind:'throw-probe',release,diagnostics:true},p=stock.calculateSimulation(x,job),q=stock.calculateSimulation(v,job);
   if(!p.available||!q.available)continue;
   const choices=new Map(q.candidates.map(c=>[c.receiver+':'+c.type,c]));
   for(const c of p.candidates){
    const d=choices.get(c.receiver+':'+c.type);if(!d)continue;
    assert.equal(c.diagnostics.targetDepth,d.diagnostics.targetDepth);
    const window=c.diagnostics.releaseSeparation>=3&&c.diagnostics.releaseGap>=2.2&&c.diagnostics.targetDepth>=0&&c.diagnostics.targetDepth<=18?'clean open short':'controls';
    for(const key of [...groups,groups[1]+'/'+window]){
     const g=outcomes[key]??={n:0,catchGains:0,catchLosses:0,pickGains:0,pickLosses:0};
     g.n++;
     for(const [event,label] of [['COMPLETE','catch'],['INTERCEPTION','pick']]){
      g[label+'Gains']+=+(c.result!==event&&d.result===event);
      g[label+'Losses']+=+(c.result===event&&d.result!==event);
     }
    }
   }
  }
 }
 if((pa.deepOneReviewGaps!==pb.deepOneReviewGaps||pa.assignments!==pb.assignments)&&examples.length<12)examples.push({i,shell:x.s[5],call:x.s[0],pa,pb});
}
console.log(JSON.stringify({scope:'Modeled 60 Hz trajectories; review labels are not claims of coverage effectiveness',seed,n,scopes,outcomes,examples}));
}
