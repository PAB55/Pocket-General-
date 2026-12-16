'use strict';
// Diagnostic only. Uses existing browser-engine timing probes.
function summarizeDecisionRisk(games){
 const snaps=games.flatMap(g=>g.timingAudit||[]),times=[1,2,3,4],types=["bullet","touch","lob"],outcomes=["COMPLETE","INCOMPLETE","INTERCEPTION"];
 if(!snaps.length)throw Error("No timing probes");
 const ratio=(a,b)=>b?a/b:null,picks=a=>a.filter(x=>x.result==="INTERCEPTION").length,meanRisk=a=>ratio(a.reduce((s,x)=>s+x.pickRisk,0),a.length);
 const basic=a=>({attempts:a.length,interceptions:picks(a),interceptionRate:ratio(picks(a),a.length),meanIntendedPathRisk:meanRisk(a)});
 function stats(a){
  const on=a.filter(x=>!x.offTarget),off=a.filter(x=>x.offTarget);
  return {...basic(a),completionRate:ratio(a.filter(x=>x.result==="COMPLETE").length,a.length),onTarget:basic(on),offTarget:basic(off),onTargetBrier:ratio(on.reduce((s,x)=>s+(x.pickRisk-Number(x.result==="INTERCEPTION"))**2,0),on.length)};
 }
 const rank=a=>a.slice().sort((x,y)=>x.pickRisk-y.pickRisk||y.catchChance-x.catchChance||x.receiver-y.receiver||types.indexOf(x.type)-types.indexOf(y.type));
 function pairStats(p){
  const highOnly=p.filter(([l,h])=>l.result!=="INTERCEPTION"&&h.result==="INTERCEPTION").length,lowOnly=p.filter(([l,h])=>l.result==="INTERCEPTION"&&h.result!=="INTERCEPTION").length;
  return {pairs:p.length,low:stats(p.map(x=>x[0])),high:stats(p.map(x=>x[1])),meanRiskSpread:ratio(p.reduce((s,[l,h])=>s+h.pickRisk-l.pickRisk,0),p.length),highOnlyPicks:highOnly,lowOnlyPicks:lowOnly,pairedInterceptionRateDifference:ratio(highOnly-lowOnly,p.length)};
 }
 const seen=new Set();
 for(const s of snaps){
  const key=JSON.stringify([s.seed,s.snap]);
  if(seen.has(key)||!Number.isSafeInteger(s.seed)||!Number.isSafeInteger(s.snap)||!Number.isFinite(s.deadline)||typeof s.coverage!=="string"||!Array.isArray(s.windows)||s.windows.length!==4)throw Error("Invalid or duplicate snap");
  seen.add(key);let identity=null;
  for(let i=0;i<4;i++){
   const w=s.windows[i];
   if(w.release!==times[i]||w.available!==(w.release<s.deadline)||!Array.isArray(w.candidates))throw Error("Invalid window");
   if(!w.available){if(w.candidates.length)throw Error("Closed window has throws");continue;}
   const by=new Map();
   for(const x of w.candidates){
    if(!Number.isInteger(x.receiver)||x.receiver<0||x.receiver>4||!types.includes(x.type)||!outcomes.includes(x.result)||typeof x.offTarget!=="boolean"||!Number.isFinite(x.pickRisk)||x.pickRisk<0||x.pickRisk>1||!Number.isFinite(x.catchChance)||x.catchChance<0||x.catchChance>1)throw Error("Invalid candidate");
    if(!by.has(x.receiver))by.set(x.receiver,new Set());
    const set=by.get(x.receiver);if(set.has(x.type))throw Error("Duplicate trajectory");set.add(x.type);
   }
   if(!by.size||[...by.values()].some(s=>s.size!==3))throw Error("Incomplete receiver trajectory set");
   const id=[...by.keys()].sort((a,b)=>a-b).join(",");
   if(identity!==null&&identity!==id)throw Error("Unmatched receiver set");identity=id;
  }
 }
 const separated=p=>p.filter(([l,h])=>h.pickRisk-l.pickRisk>=.05);
 function windowReport(cohort,i){
  const open=cohort.map(s=>s.windows[i]).filter(w=>w.available),all=open.flatMap(w=>w.candidates),receiver=[],trajectory=[];
  for(const w of open){
   const by=new Map();
   for(const x of w.candidates){if(!by.has(x.receiver))by.set(x.receiver,[]);by.get(x.receiver).push(x);}
   const groups=[...by.values()].map(rank);
   // Receiver choice compares the safest available trajectory for each receiver.
   const best=rank(groups.map(a=>a[0]));if(best.length>=2)receiver.push([best[0],best.at(-1)]);
   // Trajectory choice holds the intended receiver fixed.
   for(const a of groups)trajectory.push([a[0],a.at(-1)]);
  }
  const bins=[0,.05,.15,.30,1.000001];
  return {release:times[i],passCalls:cohort.length,open:open.length,closed:cohort.length-open.length,all:stats(all),riskBins:bins.slice(0,-1).map((min,j)=>({min,max:Math.min(1,bins[j+1]),upperInclusive:j===3,...stats(all.filter(x=>x.pickRisk>=min&&x.pickRisk<bins[j+1]))})),receiverChoice:pairStats(receiver),receiverChoiceSeparated:pairStats(separated(receiver)),trajectoryChoice:pairStats(trajectory),trajectoryChoiceSeparated:pairStats(separated(trajectory))};
 }
 const report=cohort=>times.map((_,i)=>windowReport(cohort,i)),matched=snaps.filter(s=>s.windows.every(w=>w.available));
 return {schema:1,games:games.length,passCalls:snaps.length,allFourMatchedCalls:matched.length,windows:report(snaps),matchedWindows:report(matched),byCoverage:Object.fromEntries([...new Set(snaps.map(s=>s.coverage))].sort().map(c=>[c,report(snaps.filter(s=>s.coverage===c))])),limitations:["Intended-path risk does not marginalize execution error; on-target Brier is conditional and descriptive.","Receiver and trajectory choices are risk rankings, not EPA-optimal reads.","Separated pairs require at least five percentage points of risk spread; overall pairs include ties.","Counterfactuals share plays and game seeds; candidate observations are not independent.","Closed windows are unavailable, not automatic sacks; matched windows condition on pocket survival.","Synthetic diagnostic, not human or NFL calibration; no gameplay changes."]};
}
function selfTest(summarize){
 let checks=0;const check=(b,m)=>{if(!b)throw Error("Test failed: "+m);checks++;};
 const c=(receiver,type,pickRisk,result,offTarget=false)=>({receiver,type,pickRisk,result,offTarget,catchChance:.5});
 const a=[c(0,"bullet",0,"COMPLETE"),c(0,"touch",.1,"INCOMPLETE"),c(0,"lob",.4,"INTERCEPTION"),c(1,"bullet",.2,"INTERCEPTION",true),c(1,"touch",.25,"INCOMPLETE"),c(1,"lob",.3,"COMPLETE")];
 const snap=(seed,deadline)=>({seed,snap:0,coverage:"Cover 3",deadline,windows:[1,2,3,4].map(release=>({release,available:release<deadline,candidates:release<deadline?a.map(x=>({...x})):[]}))});
 const input=[{timingAudit:[snap(1,5),snap(2,2.5)]}],r=summarize(input),w=r.windows[0];
 check(r.passCalls===2&&r.allFourMatchedCalls===1,"cohort");
 check(w.all.attempts===12&&w.all.interceptions===4,"accounting");
 check(w.all.onTarget.attempts===10&&w.all.offTarget.interceptions===2,"execution split");
 check(w.receiverChoice.pairs===2&&w.receiverChoice.highOnlyPicks===2&&w.receiverChoice.pairedInterceptionRateDifference===1,"receiver pairs");
 check(w.trajectoryChoice.pairs===4&&w.trajectoryChoice.highOnlyPicks===2&&w.trajectoryChoice.lowOnlyPicks===2,"trajectory pairs");
 check(w.riskBins.reduce((s,b)=>s+b.attempts,0)===12,"bin accounting");
 check(r.windows[3].closed===1&&r.matchedWindows[0].open===1,"survival");
 check(Math.abs(w.all.onTargetBrier-.1045)<1e-12,"Brier");
 check(w.trajectoryChoiceSeparated.pairs===4&&w.receiverChoiceSeparated.pairs===2,"separated pairs");
 const reject=mutate=>{const v=JSON.parse(JSON.stringify(input));mutate(v);let failed=false;try{summarize(v);}catch(e){failed=true;}check(failed,"reject malformed data");};
 reject(v=>v[0].timingAudit.push(v[0].timingAudit[0]));
 reject(v=>v[0].timingAudit[0].windows[0].candidates.pop());
 reject(v=>v[0].timingAudit[0].windows[0].candidates[0].offTarget=null);
 reject(v=>v[0].timingAudit[0].windows[0].candidates[0].pickRisk=1.1);
 reject(v=>v[0].timingAudit[1].windows[3].candidates.push(a[0]));
 return checks+" deterministic fixture checks passed";
}
module.exports={summarizeDecisionRisk,selfTest};
if(require.main===module){
 if(process.argv.includes('--self-test'))console.log(selfTest(summarizeDecisionRisk));
 else{
 const fs=require('node:fs'),path=require('node:path'),{validateSource}=require('./full_game_smoke_test.cjs');
 const arg=(name,fallback,max)=>{const raw=process.argv.find(v=>v.startsWith('--'+name+'='));const n=raw?Number(raw.split('=')[1]):fallback;if(!Number.isSafeInteger(n)||n<1||n>max)throw Error('Invalid '+name);return n;};
 const gamesPerCohort=arg('games',2,24),maxSnapsPerGame=arg('snaps',8,200),seeds=[0,24,48],source=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
 const games=seeds.flatMap(seed=>validateSource(source,'imperfect',true,gamesPerCohort,seed,{maxSnapsPerGame,timing:true}));
 console.log(JSON.stringify({seeds,gamesPerCohort,maxSnapsPerGame,...summarizeDecisionRisk(games)},null,2));
 }
}
