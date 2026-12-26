'use strict';
const fs=require('fs'),assert=require('assert/strict'),root=require('node:path').resolve(__dirname,'..'),cand=root,W=require(cand+'/engine/simulation-worker'),L=require(root+'/scripts/diverse_physics_lab.cjs').createDiverseLab(fs.readFileSync(root+'/index.html','utf8'),W,require(root+'/scripts/physics_self_play.cjs').createLab);
function instrument(dir){const s=fs.readFileSync(dir+'/engine/simulation-worker.js','utf8'),p=s.replace('   candidates.push({receiver:i,type,pickRisk:',`   let witness=null;
 if(actual.result==='COMPLETE'){
 const e=runAfterCatch({...actual}),frames=e.runFrames,origin=frames[0].rx[i],goalZ=goal();
 const z=frames.map((f,k)=>{const t=Math.min(1,k*DT/.12),blend=t*t*(3-2*t);return f.rx[i].z+(e.goalLineBall?(actual.catchPoint.z-origin.z)*(1-blend):0);});
 witness={reason:e.deadReason,gain:e.gain,catchGain:e.catchGain,goalLineBall:!!e.goalLineBall,goalZ,arrival:actual.end,point:actual.catchPoint,origin,final:z.at(-1),crossed:z.some(v=>v>=goalZ),premature:z.slice(0,-1).some(v=>v>=goalZ),end:e.end};
 }
 candidates.push({witness,receiver:i,type,pickRisk:`);
 assert.notEqual(p,s);return new Function(p+'\nreturn calculateSimulation;')();}
const A=instrument(root),B=A,stats={options:0,complete:0,goalLine:0,td:[0,0],changes:0,invalid:[0,0],preExact:0},changed=[];
for(let j=0;j<96;j++){
 const q=L.scenario('yac-lanes-endzone:'+j,true);q.spot=[1,2,3,90,95,98,20,50,70,79,82,85,88,93,97,99][Math.floor(j/6)%16];q.need=Math.min(q.need,100-q.spot);const v=L.input(q,['Cover 1','Cover 2','Cover 3','Cover 4','Cover 0 blitz','Cover 2 Man'][j%6]);
 for(const release of [.65,1.05,1.65,2.25]){
  const job={kind:'throw-probe',release},a=A({...v,scenarioInfo:{...v.scenarioInfo,yacLaneShadow:false}},job),b=B(v,job);assert.deepEqual({...a,candidates:[]},{...b,candidates:[]});
  for(let i=0;i<a.candidates.length;i++){
   stats.options++;const {witness:x,...u}=a.candidates[i],{witness:y,...z}=b.candidates[i];assert.deepEqual(u,z);if(!x){assert.equal(y,null);continue;}
   stats.complete++;assert.equal(x.arrival,y.arrival);assert.deepEqual(x.point,y.point);assert.deepEqual(x.origin,y.origin);assert.equal(x.goalLineBall,y.goalLineBall);stats.preExact++;
   if(x.goalLineBall)stats.goalLine++;
   for(const [k,r] of [x,y].entries()){
    const td=r.reason==='TOUCHDOWN';stats.td[k]+=+td;
    const invalid=td?!(r.final>=r.goalZ&&!r.premature&&r.gain===r.goalZ):r.crossed||r.gain>=r.goalZ;
    stats.invalid[k]+=+invalid;if(invalid)changed.push({j,release,side:k,invalid,r});
   }
   if(x.reason!==y.reason||x.gain!==y.gain){stats.changes++;changed.push({j,release,receiver:u.receiver,type:u.type,a:x,b:y});}
  }
 }
}
assert(stats.options>5000);assert.deepEqual(stats.invalid,[0,0]);console.log(JSON.stringify({stats,changed:changed.slice(0,30)},null,2));
