'use strict';
// Matched pre-release audit. No change to the production worker.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const file=path.join(__dirname,'../engine/simulation-worker.js'), source=fs.readFileSync(file,'utf8'), stock=require(file);
const needle='move(p,target,speed,acc*(scenarioInfo?.tracking?1:snapAcceleration(time,.55,.32)));';
assert.equal(source.split(needle).length,2);
let tap;
const audit=new Function('tap',source.replace(needle,`if(deep)tap(j,i,base,zone[i],sim[j].rx[0],p,target,speed);\n`+needle)+'\nreturn calculateSimulation;')((...v)=>tap(...v));
const {createLab}=require('./physics_self_play.cjs'),{createDiverseLab}=require('./diverse_physics_lab.cjs'), lab=createDiverseLab(fs.readFileSync(path.join(__dirname,'../index.html'),'utf8'),stock,createLab);
const release=[2.2,2.5,2.8,3.1], arms=['shallow','vertical'];
const med=v=>v.length?+v.sort((a,b)=>a-b)[Math.floor((v.length-1)/2)].toFixed(2):null;
let parity=0, matched=0, unavailable=0;
const output={};
for(const split of ['outside-third-4062','outside-third-71df']){
 const matchedPairs=[];
 for(let i=0;i<72;i++){
  const sign=i%2?1:-1, x=sign*(16+(i%5)*.9);
  const sample=lab.input(lab.scenario(split+':'+i,true),'Cover 3');
  Object.assign(sample,{difficulty:1.13,campaign:false,practiceCoverThree:true,cover3FlightPreview:true,mir:1,eyes:[]});
  sample.s[3]=20+i%25;
  sample.s[6][0]=[[x,0],[x,10+(i%4)],[sign*25.3,36],[sign*25.3,51]];
  const paired=[];
  for(const arm of arms){
   const input=structuredClone(sample);
   // Same receiver, launch point, lineup, weather and timing. Only the inside route branches.
   input.s[6][1]=arm==='vertical'?[[sign*6,-1],[sign*6,5],[sign*6,43]]:[[sign*6,-1],[sign*6,5],[sign*1,5],[sign*-7,5]];
   const frames=[];tap=(j,k,b,assigned,r,p,target,speed)=>{if(b.x*sign>14)frames[j]={k,assigned,rx:r,dx:p.x,dz:p.z,rv:p.vz,tx:target.x,tz:target.z,speed}};
   const job={kind:'throw-probe',release:release[Math.floor(i/2)%release.length],diagnostics:true};
   const a=audit(input,job), b=stock.calculateSimulation(input,job); assert.deepEqual(a,b);parity++;
   if(!a.available){paired.push(null);continue;}
   const fr=frames[Math.floor(job.release*60+1e-7)], prior=frames[Math.floor((job.release-.25)*60+1e-7)];
   assert(fr&&prior);
   const eligible=a.candidates.filter(p=>p.receiver===0&&p.diagnostics.targetDepth>=30);
   paired.push({fr, prior, eligible});
  }
  if(paired.includes(null)){unavailable++;continue;}
  const [a,b]=paired;assert.deepEqual(a.fr.rx,b.fr.rx);
  if(!a.eligible.length||!b.eligible.length)continue;
  // Match pass types; retain one positioning measurement per lineup.
  const passes=a.eligible.map(t=>[t,b.eligible.find(u=>u.type===t.type)]).filter(p=>p[1]);
  if(!passes.length)continue;
  matchedPairs.push({a,b,passes});matched++;
 }
 output[split]={
   pairs:matchedPairs.length,
   passesMatched:matchedPairs.reduce((sum,x)=>sum+x.passes.length,0),
   changedCompletion:matchedPairs.reduce((sum,{passes})=>sum+passes.filter(([a,b])=>(a.result==='COMPLETE')!==(b.result==='COMPLETE')).length,0),
   assignmentChanged:matchedPairs.filter(({a,b})=>a.fr.assigned!==b.fr.assigned).length,
   medianVerticalMinusShallowPositionZ:med(matchedPairs.map(({a,b})=>b.fr.dz-a.fr.dz)),
   medianAbsolutePositionShift:med(matchedPairs.map(({a,b})=>Math.hypot(a.fr.dx-b.fr.dx,a.fr.dz-b.fr.dz))),
   arms:Object.fromEntries(arms.map((arm,i)=>{
    const rows=matchedPairs.map(x=>i?x.b:x.a), assigned=rows.filter(({fr})=>fr.assigned===0),
     trailing=assigned.filter(({fr})=>fr.dz<fr.rx.z+1), longstanding=trailing.filter(({prior,fr})=>prior.assigned===0&&prior.tz>=prior.rx.z+1&&fr.tz>=fr.rx.z+1);
    return [arm,{assigned:assigned.length,assignedButLessThanYardAhead:trailing.length,stillTrackingAheadAtBothTimesWhileTrailing:longstanding.length,assignedTrailingTargetNotAhead:trailing.filter(({fr})=>fr.tz<fr.rx.z+1).length,medianDistanceToTargetWhenTrailing:med(trailing.map(({fr})=>Math.hypot(fr.dx-fr.tx,fr.dz-fr.tz))),medianDownfieldVelocityWhileTrailing:med(trailing.map(({fr})=>fr.rv)),medianDepthDeficitWhileTrailing:med(trailing.map(({fr})=>fr.rx.z-fr.dz)),medianTargetDepthAboveReceiverWhileTrailing:med(trailing.map(({fr})=>fr.tz-fr.rx.z))}];
   }))
 };
}
assert.equal(parity,288);assert(matched>=50);
console.log(JSON.stringify({workerSHA256:crypto.createHash('sha256').update(source).digest('hex'),parity,matched,unavailable,splits:output},null,2));
