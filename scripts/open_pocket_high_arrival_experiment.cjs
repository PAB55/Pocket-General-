'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const base=require.resolve('../engine/simulation-worker.js'),src=fs.readFileSync(base,'utf8');
const load=s=>{const m={exports:{}};new Function('module',s)(m);return m.exports};
const replace=(s,a,b)=>{assert.equal(s.split(a).length,2);return s.replace(a,b)};
const candidate=replace(replace(src,'let cleanWaitUntil=null,routineWaitStart=null;','let cleanWaitUntil=null,routineWaitStart=null,highWaitStart=null;'),'if(!stillClosing&&!routineWait){',`// Wait briefly only on a descending, reachable ball above the two-hand band.
    let highWait=false;
    if(cleanWindow&&nearest>=4.65&&z>2.30&&z<=2.80&&e.height(elapsed+DT)<z){
     const dx=ball.x-receiver.x,dz=ball.z-receiver.z,vx=(e.target.x-e.from.x)/e.travel-receiver.vx,vz=(e.target.z-e.from.z)/e.travel-receiver.vz;
     const t0=highWaitStart??elapsed;
     for(let dt=DT;elapsed+dt<=t0+3*DT+1e-9&&elapsed+dt<=e.travel;dt+=DT){
      const newHeight=e.height(elapsed+dt);
      if(newHeight>=1.15&&newHeight<=2.30&&Math.hypot(dx+dt*vx,dz+dt*vz)<=Math.min(.85,reach+.04)){highWaitStart=t0;highWait=true;break;}
     }
    }
    if(!stillClosing&&!routineWait&&!highWait){`);
const a=load(src),b=load(candidate);
for(const file of process.argv.slice(2)){
 const cases=JSON.parse(fs.readFileSync(file,'utf8'));let n=0,gains=0,losses=0,retimed=0,lower=0,defenseChanges=0,shortGains=0;const flips=[];
 for(const x of cases)for(const release of [.82,1.19,1.55,2.07]){
  const job={kind:'throw-probe',release,diagnostics:true},one=a.calculateSimulation(x,job),two=b.calculateSimulation(x,job);
  assert.deepEqual([one.available,one.limit,one.candidates.length],[two.available,two.limit,two.candidates.length]);
  for(let j=0;j<one.candidates.length;j++){const u=one.candidates[j],v=two.candidates[j],before=u.diagnostics.actualAttempt,after=v.diagnostics.actualAttempt;
   n++;assert.equal(u.offTarget,v.offTarget);assert.equal(u.diagnostics.executionChance,v.diagnostics.executionChance);
   if(u.pickRisk!==v.pickRisk||JSON.stringify(u.contact)!==JSON.stringify(v.contact))defenseChanges++;
   if(before&&after&&after.elapsed!==before.elapsed){retimed++;if(after.height<before.height)lower++;}
   if(u.result!==v.result){const improvement=v.result==='COMPLETE';gains+=improvement;losses+=u.result==='COMPLETE';shortGains+=improvement&&before?.separation>=4.5;flips.push({day:x.day,snap:x.snap,concept:x.s[0],release,type:u.type,receiver:u.receiver,from:u.result,to:v.result,before,after});}
  }
 }
 console.log(JSON.stringify({file,n,gains,losses,retimed,lower,defenseChanges,shortGains,flips}));
}
