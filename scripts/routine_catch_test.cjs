'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {fixture}=require('./open_pocket_audit.cjs');
const source=pocketOnly(fs.readFileSync(path.join(__dirname,'../engine/simulation-worker.js'),'utf8'));
function withoutIntermediateRollout(src){
 return src.replace(/^    \/\/ Allow a fast-closing short rollout[^]*?(?=^    if\(!stillClosing&&!routineWait\)\{)/m,'');
}
function pocketOnly(src){
 return withoutIntermediateRollout(src).replace(/^ \/\/ Once an accurate pass[^]*?^ const cleanWindow=difficulty>1\.05&&catchContext/m,' const cleanWindow=difficulty>1.05&&!extended');
}
function previous(src){
 return pocketOnly(src).replace(/^\/\/ Routine catches[^]*?^\/\/ A downfield defensive tip/m,'// A downfield defensive tip')
  .replace('cleanWaitUntil=null,routineWaitStart=null;','cleanWaitUntil=null;')
  .replace(/^    \/\/ If a truly wide-open[^]*?^    const stillClosing=/m,'    const stillClosing=')
  .replace('if(!stillClosing&&!routineWait){','if(!stillClosing){')
  .replace('    if(cleanWindow)chance=routineCatchChance(chance,nearest,reach,z,RECEIVERS[e.i][2]);\n','');
}
const load=s=>{const m={exports:{}};new Function('module',s)(m);return m.exports;};
function run(base,candidate,seed,n=56){
 const r={attempts:0,qualified:0,baselineCompletions:0,candidateCompletions:0,baselineINT:0,candidateINT:0,baselineOffTarget:0,candidateOffTarget:0,changedForecasts:0,retimed:0,moreAccessible:0,gains:0,losses:0,routineCatchN:0,baselineRoutineFailed:0,candidateRoutineFailed:0,baselineRoutineChance:0,candidateRoutineChance:0};
 for(let i=0;i<n;i++)for(const release of [.65,.92,1.19,1.67]){
  const input=fixture(i,seed);
  if(i%9===1){input.extended=true;input.ex=.55;input.side=1;input.scenarioInfo.playerRollout=true;}
  if(i%9===3)input.difficulty=1;
  if(i%5===2)input.RECEIVERS[1][2]=65;
  if(i%5===3)input.RECEIVERS[1][2]=85;
  if(i%12===0)input.s[3]=6;
  const opt={kind:'throw-probe',release,diagnostics:true},u=base.calculateSimulation(input,opt),v=candidate.calculateSimulation(input,opt);
  assert.equal(u.available,v.available);assert.equal(u.contactTime,v.contactTime);
  for(let j=0;j<u.candidates.length;j++){
   const a=u.candidates[j],b=v.candidates[j],d=a.diagnostics,x=d.actualAttempt,y=b.diagnostics.actualAttempt;
   r.attempts++;r.baselineCompletions+=a.result==='COMPLETE';r.candidateCompletions+=b.result==='COMPLETE';
   r.baselineINT+=a.result==='INTERCEPTION';r.candidateINT+=b.result==='INTERCEPTION';
   r.baselineOffTarget+=a.offTarget;r.candidateOffTarget+=b.offTarget;
   const gate=!input.extended&&input.difficulty>1.05&&d.pressure>=2.5&&d.releaseSeparation>=3&&d.targetDepth>=0&&d.targetDepth<=18;
   if(!gate)assert.deepEqual(a,b,'Only the clean/open cohort may change.');
   if(!gate||a.offTarget||!x||x.separation<=3.75)assert.deepEqual([a.result,a.contact,x],[b.result,b.contact,y]);
   if(a.catchChance!==b.catchChance){assert(gate);r.changedForecasts++;}
   if(!gate||a.offTarget||!x)continue;
   r.qualified++;
   if(y?.elapsed!==x.elapsed){
    assert(y&&y.elapsed>x.elapsed&&y.elapsed-x.elapsed<=.05+1e-8);
    r.retimed++;r.moreAccessible+=y.reach<x.reach;
   }
   if(a.result!==b.result){
    r.gains+=b.result==='COMPLETE';r.losses+=a.result==='COMPLETE';
   }
   if(x.reach<=.85&&x.separation>=4.2&&x.height>=1.1&&x.height<=2.45&&y&&x.elapsed===y.elapsed){
    r.routineCatchN++;r.baselineRoutineFailed+=a.result!=='COMPLETE';r.candidateRoutineFailed+=b.result!=='COMPLETE';
    r.baselineRoutineChance+=x.chance;r.candidateRoutineChance+=y.chance;
   }
  }
 }
 assert.equal(r.baselineINT,r.candidateINT);assert.equal(r.baselineOffTarget,r.candidateOffTarget);
 assert(r.gains>=r.losses);
 return {...r,baselineRoutineChance:r.baselineRoutineChance/r.routineCatchN,candidateRoutineChance:r.candidateRoutineChance/r.routineCatchN};
}
module.exports={withoutIntermediateRollout,pocketOnly,previous,run};
if(require.main===module){
 const fn=source.slice(source.indexOf('function routineCatchChance('),source.indexOf('function resolvePassFlight('));
 const chance=new Function('const cl=(x,l,h)=>Math.max(l,Math.min(h,x));'+fn+';return routineCatchChance')();
 assert.equal(chance(.92,5.25,.40,1.85,75),.975);
 assert.equal(chance(.66,5,1.3,1.85,75),.66,'Stretch catches keep their original chance.');
 assert.equal(chance(.64,2.8,.55,1.85,75),.64,'A contested catch should not be helped.');
 assert.equal(chance(.90,5,.55,2.9,75),.90,'A high ball is not a routine catch.');
 const baseline=load(previous(source)),candidate=load(source);
 const count=Number(process.env.ROUTINE_N??56);
 const results=[1061327,1260913,...(process.env.ROUTINE_HOLDOUT? [1680691]:[])].map(seed=>({seed,...run(baseline,candidate,seed,count)}));
 console.log(JSON.stringify({scope:'Paired competitive synthetic throws; prospectively selected seeds. This is not an NFL tracking calibration.',results},null,2));
 assert(results.every(r=>r.routineCatchN>=10&&r.retimed>=10&&r.moreAccessible/r.retimed>=.9&&r.candidateRoutineChance>r.baselineRoutineChance));
 assert(results.reduce((a,r)=>a+r.gains-r.losses,0)>0);
}
