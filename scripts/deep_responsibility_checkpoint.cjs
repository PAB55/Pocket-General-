'use strict';
// Synthetic matched coaching checkpoint. Instrument an in-memory Node copy, never the worker asset.
const fs=require('node:fs'),path=require('node:path'),Module=require('node:module'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),file=path.join(root,'engine/simulation-worker.js');
const source=fs.readFileSync(file,'utf8'),live=require(file);
const {createLab}=require('./physics_self_play.cjs'),{createDiverseLab}=require('./diverse_physics_lab.cjs');
const lab=createDiverseLab(fs.readFileSync(path.join(root,'index.html'),'utf8'),live,createLab);
function makeWorker(){
 let code=source;
 const replace=(a,b)=>{assert.equal(code.split(a).length,2,a);code=code.replace(a,b);};
 replace('function buildSim(){','const checkpoint=[];function buildSim(){checkpoint.length=0;');
 replace('const aim=deep?m.safety:m.corner,w=',"if(job?.kind==='responsibility-checkpoint'&&time<=4.2){const row=checkpoint[j]??={};(row.exchange??={})[i]={out:m.out,inside:m.inside,flat:m.flat};}const aim=deep?m.safety:m.corner,w=");
 replace('move(p,target,speed,acc*(scenarioInfo?.tracking?1:snapAcceleration(time,.55,.32)));});',`if(job?.kind==='responsibility-checkpoint'&&time<=4.2){
  const row=checkpoint[j]??={};row.def??=[];row.def[i]={slot:i,assignment:zone[i],target,recognition,deep:!!deep,side:Math.sign(base.x),vx:p.vx,vz:p.vz,flatEligible:!deep&&Math.abs(base.x)>=17};
 }move(p,target,speed,acc*(scenarioInfo?.tracking?1:snapAcceleration(time,.55,.32)));});`);
 const statement=" if(job?.kind==='agent-snap')return agentSnap";
 replace(statement,` if(job?.kind==='responsibility-checkpoint'){
  buildSim();
  return {dt:DT,limit,contactTime,frames:checkpoint.map((o,j)=>({...o,rx:sim[j].rx,cv:sim[j].cv})),zoneRecognition:defenseIQ(difficulty).recognition};
 }
`+statement);
 const m=new Module(file,module);m.filename=file;m.paths=Module._nodeModulePaths(path.dirname(file));m._compile(code,file);return m.exports;
}
const worker=makeWorker();
const concepts=['twin','curl','lateFlat'];
function fixture(seed,i,concept,scheme='Cover 2'){
 const q=lab.scenario(seed+':'+i,true);
 q.spot=24+i%9;q.need=8;q.rush=4;q.mirror=i%2?1:-1;q.weather='clear';
 const v=lab.input(q,scheme),outer=21+i%3,slot=7+i%3,stem=12+i%3;
 // All variants have the same called initial stems. Judge when actual physical motion first differs,
 // not when a waypoint changes: a receiver can visibly decelerate to sell the break.
 const rb=concept==='lateFlat'?[[9,-4],[10,0],[14,2],[24,3.8]]:[[9,-4],[10,0],[7,2],[2,4.5]];
 v.s[6]=[[[-23,0],[-23,15],[-25,15]],[[-11,-1],[-9,7],[-15,7]],
  concept==='curl'?[[slot,-1],[slot,stem],[slot-.7,stem-2]]:[[slot,-1],[slot,stem],[slot,33],[slot+1,45]],
  [[outer,0],[outer,stem],[outer,33],[outer,46]],rb];
 v.difficulty=1.13;v.campaign=false;
 return v;
}
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const positionDiff=(a,b,field,ids)=>a.frames.findIndex((p,j)=>ids.some(i=>dist(p[field][i],b.frames[j][field][i])>1e-7));
function counters(){return {releaseProbes:0,deepAttempts:0,deepComp:0,deepPicks:0,shortAttempts:0,shortComp:0,shortPicks:0};}
function add(o,probe){if(!probe.available)return;o.releaseProbes++;
 for(const a of probe.candidates){
  const depth=a.diagnostics.targetDepth,key=depth>=30?'deep':depth<20?'short':null;
  if(!key)continue;
  o[key+'Attempts']++;o[key+'Comp']+=Number(a.result==='COMPLETE');o[key+'Picks']+=Number(a.result==='INTERCEPTION');
 }}
function trial(seed,i,scheme,practice,parity){
 const inputs=concepts.map(k=>{
  const v=fixture(seed,i,k,scheme);
  if(practice){v.practiceCoverTwo=true;v.scenarioInfo={...v.scenarioInfo,practiceCoverTwo:true};}
  return v;
 });
 const traces=inputs.map(inp=>worker.calculateSimulation(inp,{kind:'responsibility-checkpoint'}));
 const [twin]=traces,side=Math.sign(twin.frames[0].rx[3].x);
 const safeties=twin.frames[0].def.filter(d=>d.deep&&d.side===side).map(d=>d.slot);
 const corners=twin.frames[0].def.filter(d=>d.flatEligible&&d.side===side).map(d=>d.slot);
 assert(safeties.length>0&&corners.length>0);
 const defenders=[...corners,...safeties];
 const box={seed,i,scheme,practice,side,safeties,corners,variants:{}};
 const round=a=>a===null?null:Number(a.toFixed(4));
 for(const [k,v] of inputs.entries()){
  const t=traces[k],kind=concepts[k],result=counters();
  const evidence=defenders.map(j=>{
   const r=t.frames.findIndex((f,i)=>i*t.dt<t.limit&&f.exchange?.[j]);
   const flat=t.frames.findIndex((f,i)=>i*t.dt<t.limit&&f.exchange?.[j]?.flat===4);
   const no=t.frames.findIndex((f,i)=>i>r&&i*t.dt<t.limit&&!f.exchange?.[j]);
   return {slot:j,exchangeFirst:r<0?null:round(r*t.dt),assignedFlat:flat<0?null:round(flat*t.dt),firstRelease:no<0||r<0?null:round(no*t.dt)};
  });
  const snaps=[1.5,2.1,2.7,3.3].filter(at=>at<t.limit).map(at=>{
   const f=t.frames[Math.round(at/t.dt)],a=f.rx[2],b=f.rx[3];
   const outside=(safeties.map(j=>f.def[j].assignment).includes(3));
   const safety=(safeties.map(j=>({j,p:f.cv[j]})).sort((x,y)=>dist(x.p,a)-dist(y.p,a))[0]);
   return {at,insideAssignment:f.def[safety.j].assignment,anySafetyAssignedOutside:outside,safetyToInside:round(dist(safety.p,a)),safetyToOutside:round(dist(safety.p,b)),
    aheadOfInside:round(safety.p.z-a.z),insideDrift:round(Math.abs(safety.p.x-a.x)),outsideDrift:round(Math.abs(safety.p.x-b.x)),
    cornerFlatDepth:round(f.cv[corners[0]].z),cornerAheadOfOutside:round(f.cv[corners[0]].z-b.z),cornerOutsideDrift:round(Math.abs(f.cv[corners[0]].x-b.x)),insideRx:a,outsideRx:b,safety:safety.p};
  });
  if(parity)for(const release of [1.5,2.1,2.7,3.3]){
   const job={kind:'throw-probe',release,diagnostics:true};
   const a=live.calculateSimulation(v,job),b=worker.calculateSimulation(v,job);
   assert.deepEqual(a,b,'Read-only instrumentation changed a scored throw.');
   add(result,a);
  }
  const branch=k?(kind==='curl'?2:4):null;
  const offensiveBranch=k?positionDiff(twin,t,'rx',[branch]):-1;
  const defensiveBranch=k?positionDiff(twin,t,'cv',defenders):-1;
  const targetBranch=k?t.frames.findIndex((p,j)=>defenders.some(i=>!eq(p.def[i].target,twin.frames[j].def[i].target))):-1;
  const earliest=Math.min(t.zoneRecognition,...defenders.map(j=>t.frames[0].def[j].recognition));
  if(k){
   assert(offensiveBranch>0,kind);
   const delay=Math.round(earliest/t.dt);
   // Positions are snapshots before the current movement update. Targets may change one tick earlier.
   if(targetBranch>=0)assert(targetBranch>=offensiveBranch+delay,'Defender target reacted to unobservable route branch.');
   if(defensiveBranch>=0)assert(defensiveBranch>=offensiveBranch+delay+1,'Defender position reacted to unobservable route branch.');
  }
  box.variants[kind]={releaseLimit:round(t.limit),firstActualRouteDifference:offensiveBranch<0?null:round(offensiveBranch*t.dt),
   firstDefenderTargetDifference:targetBranch<0?null:round(targetBranch*t.dt),
   firstDefenderPositionDifference:defensiveBranch<0?null:round(defensiveBranch*t.dt),
   observedToTarget:targetBranch<0?null:round((targetBranch-offensiveBranch)*t.dt),evidence,snaps,result};
 }
 return box;
}
function audit(n,parity){
 const seeds=['checkpoint-holdout-31e5','checkpoint-holdout-f9c2'],rows=[];
 for(const seed of seeds)for(let i=0;i<n;i++){
  rows.push(trial(seed,i,'Cover 2',false,parity));
  rows.push(trial(seed,i,'Cover 2',true,parity));
  rows.push(trial(seed,i,'Cover 3',false,parity));
 }
 const summary={};
 for(const row of rows){
  const key=row.practice?'Cover 2 coached':row.scheme;
  for(const [name,v] of Object.entries(row.variants)){
   const acc=(summary[key]??={})[name]??={snaps:0,changes:0,observedToTarget:[],coachedHelp:0,coachedFlat:0,retainedThroughCurl:0,checks:0,outsideWhileTwin:0,uncoveredInsideWhileTwin:0,cornerAboveOutsideWhileTwin:0,twinReadChecks:0,...counters()};
   acc.snaps++;acc.changes+=Number(v.firstDefenderTargetDifference!==null);
   if(v.observedToTarget!==null)acc.observedToTarget.push(v.observedToTarget);
   acc.coachedHelp+=Number(v.evidence.some(x=>x.exchangeFirst!==null));
   acc.coachedFlat+=Number(v.evidence.some(x=>x.assignedFlat!==null));
   const after=v.snaps.filter(x=>name==='curl'&&x.at>v.firstActualRouteDifference+.4);
   acc.retainedThroughCurl+=after.filter(x=>x.insideAssignment===2).length;acc.checks+=after.length;
   if(name==='twin')for(const snap of v.snaps.filter(x=>x.at>=2.1)){acc.twinReadChecks++;acc.outsideWhileTwin+=Number(snap.anySafetyAssignedOutside);acc.uncoveredInsideWhileTwin+=Number(snap.insideDrift>=8);acc.cornerAboveOutsideWhileTwin+=Number(snap.cornerAheadOfOutside>=.5&&snap.cornerOutsideDrift<=4);}
   for(const key of Object.keys(counters()))acc[key]+=v.result[key];
  }
 }
 for(const bin of Object.values(summary))for(const s of Object.values(bin)){
  const times=s.observedToTarget.sort((a,b)=>a-b);
  s.observedToTarget={n:times.length,median:times.length?times[Math.floor(times.length*.5)]:null,min:times[0]??null,max:times.at(-1)??null};
 }
 return {method:'Deterministic simulated seasons, not NFL assignment labels. Read-only worker instrumentation. Routes branch after common called stems; reaction clock starts at first differing actual receiver position.',workerSha256:crypto.createHash('sha256').update(source).digest('hex'),n,seeds,summary,example:rows.slice(0,3)};
}
if(require.main===module){
 const n=Number(process.argv[2]||12);
 assert(Number.isInteger(n)&&n>0&&n<=48);
 console.log(JSON.stringify(audit(n,!process.argv.includes('--no-throws')),null,2));
}
module.exports={audit,fixture};
