'use strict';
const fs=require('fs'),assert=require('assert/strict'),path=require('path'),root=path.resolve(__dirname,'..');
const src=fs.readFileSync(root+'/engine/simulation-worker.js','utf8'),baseline=src.replace('if(!isQB&&!hand&&(goalLineBall?e.catchPoint.z>=goal():catchZ>=goal()))e.catchGain=e.gain;',''),W=require(root+'/engine/simulation-worker'),L=require('./diverse_physics_lab.cjs').createDiverseLab(fs.readFileSync(root+'/index.html','utf8'),W,require('./physics_self_play.cjs').createLab);
const covers=['Cover 1','Cover 2','Cover 3','Cover 4','Cover 0 blitz','Cover 2 Man'];
function instrument(s){
 const t=s.replace('   candidates.push({receiver:i,type,pickRisk:',`   let receipt=null;
   if(actual.result==='COMPLETE'){
    const r=runAfterCatch({...actual}),catchPosition=r.runFrames[0].rx[i];
    receipt={catchGain:r.catchGain,yac:r.yac,depth:catchPosition.z,goalLineBall:r.goalLineBall??false,ball:actual.catchPoint.z,distance:goal(),gain:r.gain,reason:r.deadReason,release:r.release,catchAt:r.catchAt,end:r.end,epa:calculateEPA(r,decisionState(),null)?.value,frames:r.runFrames};
   }
   candidates.push({receipt,receiver:i,type,pickRisk:`);
 assert.notEqual(t,s);return new Function(t+'\nreturn calculateSimulation;')();
}
assert.notEqual(baseline,src);const A=instrument(baseline),B=instrument(src);let count=0,catches=0,unchanged=0,corrected=0,negativeYac=0,frameChecks=0,samples=[];
for(let j=0;j<48;j++){
 const q=L.scenario('endzone-yac-Dec23:'+j,true);q.spot=[85,90,93,95,97,99][Math.floor(j/6)%6];q.need=Math.min(q.need,100-q.spot);
 const v=L.input(q,covers[j%6]);for(const release of [.65,1.05,1.65]){
  const job={kind:'throw-probe',release},a=A(v,job),b=B(v,job);
  assert.deepEqual({...a,candidates:[]},{...b,candidates:[]});
  for(let i=0;i<a.candidates.length;i++){
   count++;const {receipt:x,...ar}=a.candidates[i],{receipt:y,...br}=b.candidates[i];assert.deepEqual(ar,br);
   if(!x){assert.equal(y,null);unchanged++;continue;}catches++;
   const {catchGain:cx,yac:yx,...coreX}=x,{catchGain:cy,yac:yy,...coreY}=y;assert.deepEqual(coreX,coreY,'field trajectory or EPA changed');
   frameChecks+=x.frames.length;
   if(x.reason==='TOUCHDOWN'&&(x.goalLineBall?x.ball>=x.distance:x.depth>=x.distance)){
    assert.equal(cy,x.gain);assert.equal(yy,0);
    if(cx!==cy||yx!==yy){corrected++;if(samples.length<10)samples.push({j,spot:q.spot,release,i:ar.receiver,type:ar.type,depth:x.depth,goal:x.distance,gain:x.gain,old:[cx,yx],new:[cy,yy],epa:x.epa});}else unchanged++;
   }else{assert.equal(cx,cy);assert.equal(yx,yy);unchanged++;if(yx<0)negativeYac++;}
  }
 }
}
assert(count>1000&&corrected>0);console.log(JSON.stringify({scope:'End-zone receiving credit only; actual positions / catch outcomes / gain / decision forecast / EPA exact.',count,catches,corrected,unchanged,frameChecks,negativeYacPreserved:negativeYac,samples},null,2));
