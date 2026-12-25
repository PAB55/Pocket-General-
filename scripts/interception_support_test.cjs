'use strict';
// Actual modeled return followthrough: compare default against explicit internal off control.
const fs=require('fs'),assert=require('assert/strict'),root=require('node:path').resolve(__dirname,'..'),W=require(root+'/engine/simulation-worker'),B=W,lab=require(root+'/scripts/diverse_physics_lab.cjs').createDiverseLab(fs.readFileSync(root+'/index.html','utf8'),W,require(root+'/scripts/physics_self_play.cjs').createLab);
const covers=['Cover 1','Cover 2','Cover 3','Cover 4','Cover 0 blitz','Cover 2 Man'],fresh=process.argv.includes('--holdout');
let options=0,returns=0,moving=0,nonINT=0,preExact=0,outcomes=0,otherExact=0,instant=0,baselineStatic=0,baselineDeep=0,trialDeep=0,baselineOpp=0,trialOpp=0,newSevere=0,newOpp=0,maxStep=0,maxStart=0;
const rows=[];
for(let j=0;j<(fresh?96:36);j++){
 const x=lab.input(lab.scenario((fresh?'return-support-final-20261225:':'return-support-dev-20261225:')+j,true),covers[j%6]);
 if(j%3){x.extended=true;x.side=j%3===1?-1:1;x.ex=.55;x.scenarioInfo.playerRollout=true;x.scenarioInfo.smoothRollout=true;}
 x.scenarioInfo.intSupportShadow=false;const y=structuredClone(x);delete y.scenarioInfo.intSupportShadow;
 for(const releaseTick of (fresh?[58,128]:[74,105])){
  const job={kind:'throw-probe',release:releaseTick/60,diagnostics:true},a=B.calculateSimulation(x,job),b=W.calculateSimulation(y,job);
  assert.deepEqual(a,b,'throw-probe or forecast changed');
  if(!a.available)continue;options+=a.candidates.length;
  let firstNon=a.candidates.find(c=>c.result!=='INTERCEPTION');
  if(firstNon){const q={kind:'render-pass-timeline',receiver:firstNon.receiver,type:firstNon.type,releaseTick};assert.deepEqual(B.calculateSimulation(x,q),W.calculateSimulation(y,q));nonINT++;}
  for(const c of a.candidates.filter(p=>p.result==='INTERCEPTION')){
   const q={kind:'render-pass-timeline',receiver:c.receiver,type:c.type,releaseTick},u=B.calculateSimulation(x,q),v=W.calculateSimulation(y,q);
   assert.deepEqual(u.play,v.play);assert.deepEqual(u.ball,v.ball);assert.equal(u.limit,v.limit);assert.equal(u.positions.length,v.positions.length);outcomes++;
   const start=Math.round(u.play.arrival*60),end=u.positions.length/44-1;assert(start<=end);
   assert.deepEqual(u.positions.slice(0,(start+1)*44),v.positions.slice(0,(start+1)*44));preExact++;
   returns++;if(end<=start){assert.deepEqual(u,v);instant++;continue;}
   let supportMove=0,deepA=0,deepB=0,oppA=0,oppB=0,step=0,newD=0,newO=0;
   for(let k=start+1;k<=end;k++){
    const a0=k*44,b0=(k-1)*44;
    for(let i=0;i<22;i++){
     if(i<11||i===u.play.owner){assert.deepEqual(u.positions.slice(a0+i*2,a0+i*2+2),v.positions.slice(a0+i*2,a0+i*2+2));otherExact++;continue;}
     let d=Math.hypot(v.positions[a0+i*2]-v.positions[b0+i*2],v.positions[a0+i*2+1]-v.positions[b0+i*2+1]);step=Math.max(step,d);if(k===start+1)maxStart=Math.max(maxStart,d);
     supportMove+=d;assert.equal(u.positions[a0+i*2],u.positions[start*44+i*2]);assert.equal(u.positions[a0+i*2+1],u.positions[start*44+i*2+1]);baselineStatic++;
    }
    for(let i=11;i<22;i++)for(let z=0;z<22;z++){if(z===i||z>i&&z>=11)continue;
     // At least one changed support player. The actual carrier versus offense is not changed.
     if(i===u.play.owner&&(z<11||z===u.play.owner))continue;
     const d=(r)=>Math.hypot(r.positions[a0+i*2]-r.positions[a0+z*2],r.positions[a0+i*2+1]-r.positions[a0+z*2+1]);
     const aa=d(u),bb=d(v);
     if(z<11){oppA+=+(aa<.35);oppB+=+(bb<.35);newO+=+(aa>=.35&&bb<.35);}
     else {deepA+=+(aa<.35);deepB+=+(bb<.35);newD+=+(aa>=.35&&bb<.35);}
    }
   }
   moving+=+(supportMove>0);baselineDeep+=deepA;trialDeep+=deepB;baselineOpp+=oppA;trialOpp+=oppB;newSevere+=newD;newOpp+=newO;maxStep=Math.max(maxStep,step);
   rows.push({j,releaseTick,receiver:c.receiver,type:c.type,returnYards:u.play.returnYards,frames:end-start,move:supportMove,deepA,deepB,oppA,oppB,newD,newO,step});
  }
 }
}
assert(returns>=20&&moving>=returns-instant-1&&baselineStatic>0&&newSevere===0&&newOpp===0&&maxStep<.5);
console.log(JSON.stringify({scope:'Exact current modeled return receipts; no NFL tracking or blocking claim',fresh,options,nonINT,returns,instant,moving,preExact,outcomes,otherExact,baselineStatic,baselineDeep,trialDeep,baselineOpp,trialOpp,newSevere,newOpp,maxStep,maxStart},null,2));
