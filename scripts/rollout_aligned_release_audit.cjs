'use strict';
// Research only: same-side moving throws vs matched live baseline. No tuning on outcomes.
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const {fixture}=require('./open_pocket_audit.cjs');
const source=fs.readFileSync(path.join(__dirname,'../engine/simulation-worker.js'),'utf8');
const load=s=>{const m={exports:{}};new Function('module',s)(m);return m.exports;};
const needle='const execution=releaseAccuracy(Math.max(0,e.target.z),releaseGap,PROFILES[selectedQB][3],releaseMovement(e.release),e.type,difficulty);';
const change=`const movement=releaseMovement(e.release);
 const early=qb(Math.max(0,e.release-5*DT)),towardX=e.target.x-e.from.x,towardZ=e.target.z-e.from.z,moveX=e.from.x-early.x,moveZ=e.from.z-early.z;
 const heading=(towardX*moveX+towardZ*moveZ)/Math.max(.001,Math.hypot(towardX,towardZ)*Math.hypot(moveX,moveZ));
 const aligned=difficulty>1.05&&extended&&side!==0&&scenarioInfo?.playerRollout===true&&!scenarioInfo?.tracking&&e.pressure>=2.5&&e.target.z>=0&&e.target.z<=12&&heading>=.65&&e.type!=='lob'&&frameAt(e.release).cv.concat(frameAt(e.release).ru).every(d=>dist(d,route(e.i,e.release))>=3);
 const execution=releaseAccuracy(Math.max(0,e.target.z),releaseGap,PROFILES[selectedQB][3],movement*(aligned?.5:1),e.type,difficulty);`;
assert(source.includes(needle));
const old=load(source),candidate=load(source.replace(needle,change));
function cases(base,i){
 const ex=[.72,.95,1.22][i%3],side=i%2?1:-1;
 const roll={...base,extended:true,ex,side,scenarioInfo:{...base.scenarioInfo,playerRollout:true}};
 return [[base,ex+.45,'pocket'],...[.25,.55,.85,1.10].map(dt=>[roll,ex+dt,'rollout'])];
}
function audit(rows,label){
 const out={label,n:0,unavailable:0,eligible:0,unchanged:0,clean:0,pressured:0,missBefore:0,missAfter:0,gains:0,losses:0,pickBefore:0,pickAfter:0,averageAccuracyGain:0,examples:[]};
 for(const [input,release,kind] of rows){
  const job={kind:'throw-probe',release,diagnostics:true};const a=old.calculateSimulation(input,job),b=candidate.calculateSimulation(input,job);
  assert.deepEqual([a.limit,a.contactTime,a.available,a.candidates.length],[b.limit,b.contactTime,b.available,b.candidates.length]);
  if(!a.available){out.unavailable++;continue;}
  for(const [i,x] of a.candidates.entries()){
   const y=b.candidates[i],u=x.diagnostics,v=y.diagnostics,change=v.executionChance-u.executionChance;
   out.n++;if(kind==='rollout')out[u.pressure>=2.5?'clean':'pressured']++;
   if(!change){out.unchanged++;assert.deepEqual(x,y);continue;}
   assert(kind==='rollout'&&input.difficulty>1.05&&u.pressure>=2.5&&u.releaseSeparation>=3&&u.targetDepth>=0&&u.targetDepth<=12&&x.type!=='lob');
   assert(change>0&&change<=.03000001);assert.equal(x.pickRisk,y.pickRisk);
   out.eligible++;out.averageAccuracyGain+=change;out.missBefore+=x.offTarget;out.missAfter+=y.offTarget;
   out.gains+=x.result!=='COMPLETE'&&y.result==='COMPLETE';out.losses+=x.result==='COMPLETE'&&y.result!=='COMPLETE';
   out.pickBefore+=x.result==='INTERCEPTION';out.pickAfter+=y.result==='INTERCEPTION';
   if(x.result!==y.result)out.examples.push({seed:input.seedPlay,concept:input.s[0],cover:input.s[5],receiver:x.receiver,style:x.type,release,old:x.result,new:y.result,from:u.deadReason,to:v.deadReason,accuracy:[u.executionChance,v.executionChance]});
  }
 }
 out.averageAccuracyGain/=Math.max(1,out.eligible);return out;
}
const runs=(process.argv.includes('--daily-only')?[]:[721401,159847,317501]).map(seed=>audit(Array.from({length:48},(_,i)=>{
 const f=fixture(i,seed);f.blockRatings=Array(5).fill([-.35,0,.3][Math.floor(i/4)%3]);f.difficulty=i%17===0?1:1.13;
 // Mirrored controls exercise motion toward each sideline.
 if(i%2)f.mir=-1;
 return cases(f,i);
}).flat(),seed));
const data=process.argv.find(x=>x.endsWith('.json'));
if(data)runs.push(audit(JSON.parse(fs.readFileSync(data,'utf8')).filter(f=>!f.calledRun&&f.passStyle==='standard'&&!f.scenarioInfo?.tracking).flatMap((f,i)=>cases(f,i)),'Daily Five browser-origin scenarios'));
console.log(JSON.stringify({scope:'Narrow half-penalty aligned platform research; no runtime changes',runs},null,2));
