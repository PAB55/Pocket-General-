'use strict';
// A synthetic, paired scope audit, not NFL tracking evidence.
// Compare to exact V6.99.90; in a shallow checkout set BASELINE_WORKER to that worker file.
const fs=require('fs'),cp=require('child_process'),assert=require('assert/strict'),html=fs.readFileSync('index.html','utf8'),src=fs.readFileSync('engine/simulation-worker.js','utf8'),base=process.env.BASELINE_WORKER?fs.readFileSync(process.env.BASELINE_WORKER,'utf8'):cp.execFileSync('git',['show','1ad8916646bdd06ab2388764bcef5a05a17a828ed6b0e9b9930c406db8e31e9a:engine/simulation-worker.js'],{encoding:'utf8'}),W=require('../engine/simulation-worker.js'),L=require('./diverse_physics_lab.cjs').createDiverseLab(html,W,require('./physics_self_play.cjs').createLab);
function instrument(s){const p=s.replace('   candidates.push({receiver:i,type,pickRisk:',`   let receipt=null;if(actual.result==='COMPLETE'||actual.result==='INTERCEPTION'){
 const a=actual.result==='COMPLETE'?runAfterCatch({...actual}):runInterception({...actual}), f=a.runFrames[0],actor=a.result==='COMPLETE'?f.rx[i]:f.cv.concat(f.ru)[actual.pickDef];
 receipt={actor,point:actual.catchPoint,catchReason:actual.deadReason,dead:a.deadReason,gain:a.gain,returnYards:a.returnYards,catchGain:a.catchGain,returnEnd:a.returnEnd,goalLineBall:a.goalLineBall??false,catchAt:a.catchAt,end:a.end,epa:calculateEPA(a,decisionState(),null)?.value,frames:a.runFrames};
 } candidates.push({receipt,receiver:i,type,pickRisk:`);
assert.notEqual(p,s);return new Function(p+'\nreturn calculateSimulation;')();}
const A=instrument(base),B=instrument(src);let n=0,cl=0,il=0,disagree={both:0,offenseBallShort:0,offenseBallAcross:0,defenseBallShort:0,defenseBallAcross:0},changed=[],scoped=0,exact=0,unchangedScope=0,nearLine=0,tdNoLonger=0,newTd=0,illegal=0,frameChecks=0,modifiedBeforeEnd=0;
for(let j=0;j<96;j++){
 const q=L.scenario('legal-spot-dec24:'+j,true);q.spot=[1,2,3,90,95,98,20,50,70,79,82,85,88,93,97,99][Math.floor(j/6)%16];q.need=Math.min(q.need,100-q.spot);const v=L.input(q,['Cover 1','Cover 2','Cover 3','Cover 4','Cover 0 blitz','Cover 2 Man'][j%6]);
 for(const release of [.65,1.05,1.65,2.25]){
  const job={kind:'throw-probe',release},a=A(v,job),b=B(v,job);assert.deepEqual({...a,candidates:[]},{...b,candidates:[]});
  for(let i=0;i<(a.candidates||[]).length;i++){
   n++;const {receipt:x,...old}=a.candidates[i],{receipt:y,...now}=b.candidates[i];assert.deepEqual(old,now,'actual pass contacts/odds changed');
   if(!x){assert.equal(y,null);exact++;continue;}const {goalLineBall:g,...after}=y,{goalLineBall:_,...before}=x;
   if(old.result==='COMPLETE')cl++;else il++;
   const goal=100-q.spot,oppAcross=x.point.z>=goal,actorAcross=x.actor.z>=goal;
   if(oppAcross!==actorAcross){disagree.both++;disagree[(old.result==='COMPLETE'?'offense':'defense')+(oppAcross?'BallAcross':'BallShort')]++;}
   if(Math.abs(x.actor.x)>26.50||Math.abs(x.point.x)>26.67||x.point.z>goal+10||x.point.z<-q.spot-10)illegal++;
   if(!g){assert.deepEqual(before,after,'outside rule scope changed');exact++;continue;}
   scoped++;assert.equal(old.result,'COMPLETE');assert(v.RECEIVERS[old.receiver][5]<=11);assert(Math.abs(x.actor.x)<=25&&Math.abs(x.point.x)<=25);assert.equal(x.catchAt,y.catchAt);assert.deepEqual(x.point,y.point);assert.deepEqual(x.actor,y.actor);
   const common=Math.min(x.frames.length,y.frames.length);assert.deepEqual(x.frames.slice(0,common),y.frames.slice(0,common),'trajectory changed before whistle');frameChecks+=common;
   const tz=(f,k)=>{let u=Math.min(1,k/60/.12),ballZ=f.rx[old.receiver].z+(x.point.z-x.actor.z)*(1-u*u*(3-2*u));return ballZ;};
   const z=y.frames.map(tz);for(let k=0;k<Math.min(8,y.frames.length);k++){let blend=Math.min(1,k/60/.12);blend=blend*blend*(3-2*blend);let actor=y.frames[k].rx[old.receiver],ballX=actor.x+(x.point.x-x.actor.x)*(1-blend);assert(Math.abs(actor.x)<=26.55&&Math.abs(ballX)<=26.55,'pylon/side line entered during tuck');}assert.equal(y.catchGain,x.point.z>=goal?goal:Math.min(goal-1,Math.round(x.point.z)));assert.equal(y.gain,y.dead==='TOUCHDOWN'?goal:Math.min(goal-1,Math.max(-q.spot,Math.round(z.at(-1)))));
   if(y.dead==='TOUCHDOWN'){assert(z.at(-1)>=goal,'touchdown before ball crossed plane');assert(z.slice(0,-1).every(z=>z<goal));}else assert(z.every(z=>z<goal),'ball crossed but no touchdown');
   if(x.dead==='TOUCHDOWN'&&y.dead!=='TOUCHDOWN')tdNoLonger++;if(x.dead!=='TOUCHDOWN'&&y.dead==='TOUCHDOWN')newTd++;
   if(JSON.stringify(before)===JSON.stringify(after)){unchangedScope++;continue;}
   changed.push({j,spot:q.spot,release,receiver:old.receiver,type:old.type,point:x.point,actor:x.actor,old:{gain:x.gain,catchGain:x.catchGain,reason:x.dead,end:x.end,epa:x.epa},new:{gain:y.gain,catchGain:y.catchGain,reason:y.dead,end:y.end,epa:y.epa,finalBallZ:z.at(-1)}});
  }
 }
}
assert(n>5000&&disagree.both>0&&changed.length>0);
console.log(JSON.stringify({n,completions:cl,picks:il,disagree,scoped,exact,unchangedScope,changed:changed.length,tdNoLonger,newTd,illegal,commonFrames:frameChecks,samples:changed.slice(0,12),outcomeChanged:changed.filter(x=>x.old.reason!==x.new.reason)},null,2));
