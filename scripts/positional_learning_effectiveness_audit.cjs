'use strict';
// Offline bounded policy search against production physics. No writes to live player policies.
function audit(source,lab,worker,{train=36,evaluate=48,passiveTrain=72,passiveEvaluate=36}={}){
 for(const n of [train,evaluate,passiveTrain,passiveEvaluate])if(!Number.isSafeInteger(n)||n<6||n>10000)throw Error('Invalid scenario budget');
 const lines=source.split('\n'),get=n=>{const i=lines.findIndex(x=>x.startsWith('function '+n+'(')),j=lines.findIndex((x,k)=>k>i&&x==='}');if(i<0||j<0)throw Error(n);return lines.slice(i,j+1).join('\n')};
 const api=new Function(['observePositionalPolicy','positionalPolicySnapshot','observedCutSample'].map(get).join('\n')+'\nreturn {observePositionalPolicy,positionalPolicySnapshot,observedCutSample}')();
 const arms=['neutral','inside','outside','hold'],actions=arms.slice(1),concepts=[{name:'INSIDE ZONE',gap:2.65,width:2.65,read:.68,stretch:0},{name:'OUTSIDE ZONE',gap:6.5,width:3.5,read:.78,stretch:1,edge:9},{name:'POWER',gap:3.8,width:1.8,read:.85,stretch:0}],schemes=['Cover 1','Cover 2','Cover 3','Cover 4','Cover 0 blitz','Cover 2 Man'];
 const profile=k=>k==='neutral'?{}:Object.fromEntries(['gap-open','gap-congested'].map(c=>[c,Object.fromEntries(actions.map(a=>[a,a===k?.45:-.45]))]));
 function play(key,i,held,policy){
  const q=lab.scenario(key+':'+i,held),v=lab.input(q,schemes[i%6]);v.mir=1;v.passStyle='rpo';v.calledRun={...concepts[Math.floor(i/6)%3],dir:i%2?1:-1};v.s[6][4][0]=[4,-5];v.scenarioInfo.hybridRunReads=true;v.RECEIVERS[4][7]=75;v.RECEIVERS[4][6]=JSON.parse(JSON.stringify(policy));
  const e=worker.calculateSimulation(v,{kind:'agent-run',learningTrace:true});if(!Number.isFinite(e.gain)||!Number.isFinite(e.epa)||!Number.isFinite(e.end))throw Error('Invalid physical run');return e;
 }
 const mean=x=>x.reduce((a,b)=>a+b,0)/Math.max(1,x.length),metrics=rows=>({n:rows.length,epa:mean(rows.map(e=>e.epa)),yards:mean(rows.map(e=>e.gain)),negative:mean(rows.map(e=>Number(e.gain<0))),explosive:mean(rows.map(e=>Number(e.gain>=20))),failedMesh:rows.filter(e=>e.failedMesh).length});
 function compare(a,b){if(a.length!==b.length||!a.length)throw Error('Unpaired comparison');const n=a.length,d=a.map((e,i)=>b[i].epa-e.epa),delta=mean(d),se=Math.sqrt(d.reduce((s,v)=>s+(v-delta)**2,0)/Math.max(1,n-1)/n);return {baseline:metrics(a),candidate:metrics(b),delta,lower95:delta-1.96*se,upper95:delta+1.96*se,traceChanges:a.filter((e,i)=>JSON.stringify(e.learningTrace)!==JSON.stringify(b[i].learningTrace)).length};}
 const player={pos:'RB'},observations={n:0};
 for(let i=0;i<passiveTrain;i++){const e=play('learn:train',i,false,api.positionalPolicySnapshot(player)),sample=api.observedCutSample({...e,i:4,runFrames:e.learningTrace.runFrames,learnedCuts:e.learningTrace.learnedCuts});if(sample&&api.observePositionalPolicy(player,sample,'train:'+i))observations.n++;}
 const frozenPassive=JSON.stringify(player),passiveProfile=api.positionalPolicySnapshot(player),pa=[],pb=[];
 for(let i=0;i<passiveEvaluate;i++){pa.push(play('learn:held',i,true,{}));pb.push(play('learn:held',i,true,passiveProfile));}
 if(JSON.stringify(player)!==frozenPassive)throw Error('Passive policy mutated in evaluation');
 const candidates=Object.fromEntries(arms.map(k=>[k,[]]));
 for(let i=0;i<train;i++)for(const k of arms)candidates[k].push(play('explore:train',i,false,profile(k)));
 const selection=arms.map(k=>({arm:k,...metrics(candidates[k])})).sort((a,b)=>b.epa-a.epa||arms.indexOf(a.arm)-arms.indexOf(b.arm)),selected=selection[0].arm,policy=profile(selected),frozen=JSON.stringify(policy),ea=[],eb=[];
 for(let i=0;i<evaluate;i++){ea.push(play('explore:held',i,true,{}));eb.push(play('explore:held',i,true,policy));}
 if(JSON.stringify(policy)!==frozen)throw Error('Candidate policy mutated in evaluation');
 const ca=[],cb=[];for(let i=0;i<200;i++){ca.push(play('explore:confirm:901',i,true,{}));cb.push(play('explore:confirm:901',i,true,policy));}
 if(JSON.stringify(policy)!==frozen)throw Error('Candidate policy mutated in confirmation');
 const confirmation=compare(ca,cb),confirmationChecks={sample:confirmation.baseline.n>=200,positiveLowerBound:confirmation.lower95>0,practicalEffect:confirmation.delta>=.05,negativeGuard:confirmation.candidate.negative<=confirmation.baseline.negative+.02,meshGuard:confirmation.candidate.failedMesh<=confirmation.baseline.failedMesh,nontrivialPolicy:confirmation.traceChanges>0};
 const comparison=compare(ea,eb),checks={sample:evaluate>=200,positiveLowerBound:comparison.lower95>0,practicalEffect:comparison.delta>=.05,negativeGuard:comparison.candidate.negative<=comparison.baseline.negative+.02,meshGuard:comparison.candidate.failedMesh<=comparison.baseline.failedMesh,nontrivialPolicy:comparison.traceChanges>0};
 return {schema:1,scope:'Synthetic physical gap-policy search; same seeds, disjoint training/evaluation identifiers; arcade EP; not NFL calibration.',passive:{training:passiveTrain,observations:observations.n,policy:passiveProfile,evaluation:compare(pa,pb)},exploration:{trainingScenarios:train,trainingEvaluations:train*arms.length,selection,selected,policy,evaluation:comparison},checks,confirmation:{seedNamespace:'explore:confirm:901',evaluation:confirmation,checks:confirmationChecks},shadowEligible:Object.values(confirmationChecks).every(Boolean),releaseEligible:false,trainingAuthorized:false};
}
module.exports={audit};
if(require.main===module){const fs=require('node:fs'),path=require('node:path'),root=path.join(__dirname,'..'),source=fs.readFileSync(path.join(root,'index.html'),'utf8'),worker=require('../engine/simulation-worker.js'),{createLab}=require('./physics_self_play.cjs'),{createDiverseLab}=require('./diverse_physics_lab.cjs');console.log(JSON.stringify(audit(source,createDiverseLab(source,worker,createLab),worker),null,2));}
