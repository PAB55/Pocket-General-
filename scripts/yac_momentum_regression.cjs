'use strict';
const fs=require('fs'),assert=require('assert/strict'),path=require('path'),root=path.resolve(__dirname,'..');
const src=fs.readFileSync(root+'/engine/simulation-worker.js','utf8'),W=require(root+'/engine/simulation-worker');
const L=require('./diverse_physics_lab.cjs').createDiverseLab(fs.readFileSync(root+'/index.html','utf8'),W,require('./physics_self_play.cjs').createLab);
const covers=['Cover 1','Cover 2','Cover 3','Cover 4','Cover 0 blitz','Cover 2 Man'];
function instrument(s){
 const t=s.replace('   candidates.push({receiver:i,type,pickRisk:',`   let receipt=null;
   if(actual.result==='COMPLETE'){
    const at=actual.end,last=Math.max(actual.release,at-DT),span=Math.max(1e-6,at-last),prev=flightSample(actual,last).rx[i],now=flightSample(actual,at).rx[i],v={x:(now.x-prev.x)/span,z:(now.z-prev.z)/span};
    const ret=runAfterCatch({...actual}),run=ret.runFrames,first=run[0].rx[i],second=run[1]?.rx[i];
    const motion=second?{jump:Math.hypot((second.x-first.x)/DT-v.x,(second.z-first.z)/DT-v.z),before:Math.hypot(v.x,v.z),after:Math.hypot((second.x-first.x)/DT,(second.z-first.z)/DT)}:null;
    let minGap=Infinity,overlaps=0,maxSpeed=0,maxAccel=0,acc60=0,vel=null;
    for(let k=1;k<run.length;k++){const a=run[k].rx[i],b=run[k-1].rx[i],x=(a.x-b.x)/DT,z=(a.z-b.z)/DT;maxSpeed=Math.max(maxSpeed,Math.hypot(x,z));
      if(vel){const a=Math.hypot(x-vel.x,z-vel.z)/DT;maxAccel=Math.max(maxAccel,a);acc60+=a>60;}vel={x,z};
      const gap=Math.min(...run[k].cv.concat(run[k].ru).map(p=>dist(a,p)));minGap=Math.min(minGap,gap);overlaps+=gap<.50;}
    receipt={at,first,arrival:now,catchGain:ret.catchGain,gain:ret.gain,yac:ret.yac,reason:ret.deadReason,end:ret.end,epa:calculateEPA(ret,decisionState(),null)?.value,motion,stats:{minGap,maxSpeed,maxAccel,acc60,overlaps,frames:run.length}};
   }
   candidates.push({receipt,receiver:i,type,pickRisk:`);
 assert.notEqual(t,s);return new Function(t+'\nreturn calculateSimulation;')();
}
const B=instrument(src);let count=0,picks=0,controls=0,motionN=0,changed=0,receipts=[[],[]],changes=[],examples=[];
const seeds=Number(process.env.YAC_N||12),prefix=process.env.YAC_BLOCK||'regression';
for(let j=0;j<seeds;j++){
 const q=L.scenario('yac-momentum-Dec23-'+prefix+':'+j,true);q.spot=[3,10,25,50,75,90][Math.floor(j/6)%6];q.need=Math.min(q.need,100-q.spot);
 const input=L.input(q,covers[j%6]);
 for(const release of [.85,1.45,2.1]){
  const job={kind:'throw-probe',release},a=B({...input,scenarioInfo:{...input.scenarioInfo,yacMomentum:false}},job),b=B(input,job);assert.deepEqual({...a,candidates:[]},{...b,candidates:[]});
  for(let i=0;i<a.candidates.length;i++){
   count++;const {receipt:x,...ar}=a.candidates[i],{receipt:y,...br}=b.candidates[i];assert.deepEqual(ar,br);
   if(!x){assert.equal(y,null);controls++;continue;}picks++;assert.equal(x.at,y.at);assert.equal(x.catchGain,y.catchGain);assert.deepEqual(x.first,y.first);assert.deepEqual(x.arrival,y.arrival);assert.deepEqual(x.first,x.arrival);if(x.motion&&y.motion){motionN++;assert.ok(y.motion.jump<=.217,'arrival velocity discontinuity above bounded acceleration: '+y.motion.jump);}
   receipts[0].push(x);receipts[1].push(y);
   if(x.gain!==y.gain||x.reason!==y.reason){changed++;if(changes.length<12)changes.push({j,release,i:ar.receiver,type:ar.type,before:{gain:x.gain,yac:x.yac,reason:x.reason},after:{gain:y.gain,yac:y.yac,reason:y.reason}});}
   if(x.motion&&y.motion&&x.motion.jump>1.25&&examples.length<10)examples.push({j,release,i:ar.receiver,type:ar.type,before:x.motion,after:y.motion});
  }
 }
}
function summary(rr){let m=rr.filter(x=>x.motion).map(x=>x.motion.jump).sort((a,b)=>a-b),p=x=>m[Math.ceil(m.length*x)-1];
 return {catches:rr.length,motionN:m.length,jumpMean:m.reduce((a,b)=>a+b,0)/m.length,jumpP95:p(.95),jumpMax:m.at(-1),jumpsOver2:m.filter(x=>x>2).length,yacMean:rr.reduce((a,r)=>a+(r.yac||0),0)/rr.length,epaSum:rr.reduce((a,r)=>a+r.epa,0),reasons:rr.reduce((a,r)=>(a[r.reason]=(a[r.reason]||0)+1,a),{}),longYac:rr.filter(x=>x.yac>=20).length,overlaps:rr.reduce((a,r)=>a+r.stats.overlaps,0),frames:rr.reduce((a,r)=>a+r.stats.frames,0),maxSpeed:Math.max(...rr.map(r=>r.stats.maxSpeed)),maxAccel:Math.max(...rr.map(r=>r.stats.maxAccel)),acc60:rr.reduce((a,r)=>a+r.stats.acc60,0)};
}
console.log(JSON.stringify({count,catches:picks,controls,motionN,changed,summary:receipts.map(summary),changes,examples},null,2));
