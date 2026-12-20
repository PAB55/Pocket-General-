'use strict';
// Paired offline probe: proximity to the receiver is not the same as position
// to play the ball. Test whether one narrow away-moving cohort is consequential.
const fs=require('node:fs'),assert=require('node:assert/strict');
const source=fs.readFileSync(require.resolve('../engine/simulation-worker.js'),'utf8');
const load=s=>{const m={exports:{}};new Function('module',s)(m);return m.exports;};
function replace(s,a,b){assert.equal(s.split(a).length,2);return s.replace(a,b);}
const hook='if(cleanWindow)chance=routineCatchChance(chance,nearest,reach,z,RECEIVERS[e.i][2]);';
const trace=`const defenderStates=defenders.map((d,j)=>{
     const receiverGap=dist(d,receiver),ballGap=dist(d,ball);
     const vx=Number.isFinite(d.vx)?d.vx:0,vz=Number.isFinite(d.vz)?d.vz:0;
     const outward=((d.x-ball.x)*vx+(d.z-ball.z)*vz)/Math.max(.001,ballGap);
     const leaving=receiverGap>=1.4&&receiverGap<3&&ballGap>=1.7&&outward>=1.5;
     return {j,receiverGap,ballGap,outward,leaving};
    });
    const softGap=cleanWindow?Math.min(...defenderStates.map(d=>d.receiverGap+(d.leaving?.60:0))):nearest;
    const closest=defenderStates.reduce((a,b)=>a.receiverGap<=b.receiverGap?a:b);
    `;
const meta='height:z,chance};if(forecast)forecastCatch';
const diagnostic=replace(replace(source,hook,trace+hook),meta,'height:z,chance,contestTrace:{closest,softGap,cleanWindow,minBallGap:Math.min(...defenderStates.map(d=>d.ballGap))}};if(forecast)forecastCatch');
const variant=replace(diagnostic,hook,`if(softGap>nearest)chance=receiverCatchChance(softGap,reach,e.pressure,RECEIVERS[e.i][2],PROFILES[selectedQB][3],extended&&side!==0,Math.max(0,e.target.z));
    `+hook);
const a=load(diagnostic),b=load(variant);
for(const file of process.argv.slice(2)){
 const cases=JSON.parse(fs.readFileSync(file,'utf8'));
 let n=0,available=0,unavailable=0,openShort=0,tightMisses=0,gains=0,losses=0,forecastChanges=0,changedActual=0;
 const shown=[],counts={retreatingTightMisses:0,eligibleAttempts:0,eligibleTightMisses:0,forecastOpenChanged:0};
 const forecastDiff=[];
 for(const x of cases){
  if(x.calledRun||x.passStyle!=='standard'||x.scenarioInfo?.tracking||x.extended)continue;
  for(const release of [.82,1.19,1.55,2.07]){
   const job={kind:'throw-probe',release,diagnostics:true},one=a.calculateSimulation(x,job),two=b.calculateSimulation(x,job);
   assert.deepEqual([one.available,one.limit,one.candidates.length],[two.available,two.limit,two.candidates.length]);
   if(!one.available){unavailable++;continue;}available++;
   for(let j=0;j<one.candidates.length;j++){
    const p=one.candidates[j],q=two.candidates[j],d=p.diagnostics,e=q.diagnostics,m=d.actualAttempt,w=e.actualAttempt,f=d.forecastAttempt;
    n++;
    assert.equal(p.offTarget,q.offTarget);assert.equal(p.pickRisk,q.pickRisk);assert.deepEqual(p.contact,q.contact);
    assert.equal(d.executionChance,e.executionChance);
    const check=z=>z&&[z.elapsed,z.reach,z.height,z.separation,z.contestTrace];
    assert.deepEqual(check(m),check(w));assert.deepEqual(check(f),check(e.forecastAttempt));
    const open=d.pressure>=2.5&&d.releaseSeparation>=3&&d.targetDepth>=0&&d.targetDepth<=18;
    const tightMiss=open&&p.result==='INCOMPLETE'&&!p.offTarget&&m?.separation<3&&!p.contact;
    const eligible=Boolean(m?.contestTrace.softGap>m?.separation+1e-9);
    if(open)openShort++;if(tightMiss)tightMisses++;
    if(tightMiss&&m.contestTrace.closest.leaving)counts.retreatingTightMisses++;
    if(eligible)counts.eligibleAttempts++;
    if(tightMiss&&eligible)counts.eligibleTightMisses++;
    if(p.catchChance!==q.catchChance){assert(open&&f?.contestTrace.softGap>f?.separation);forecastChanges++;forecastDiff.push(q.catchChance-p.catchChance);if(f.separation>=4.5)counts.forecastOpenChanged++;}
    if(m?.chance!==w?.chance){assert(eligible&&open);changedActual++;}
    if(eligible)shown.push({day:x.day,snap:x.snap,concept:x.s[0],coverage:x.s[5],release,type:p.type,receiver:p.receiver,actual:m,newChance:w.chance,old:p.result,new:q.result});
    if(p.result!==q.result){
     assert(eligible&&open);gains+=q.result==='COMPLETE';losses+=p.result==='COMPLETE';
    }
   }
  }
 }
 console.log(JSON.stringify({file,n,available,unavailable,openShort,tightMisses,counts,gains,losses,forecastChanges,changedActual,maxForecastDelta:Math.max(0,...forecastDiff),shown}));
}
