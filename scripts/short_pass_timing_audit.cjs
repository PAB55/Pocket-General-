'use strict';
// Offline-only experiment. No worker jobs, assets, or live engine behavior change.
const assert=require('node:assert/strict'),fs=require('node:fs'), path=require('node:path'),Module=require('node:module');
const {fixture}=require('./open_pocket_audit.cjs');
const workerPath=require.resolve('../engine/simulation-worker.js'), workerSource=fs.readFileSync(workerPath,'utf8'), baseline=require(workerPath);
const makeLab=()=>require('./diverse_physics_lab.cjs').createDiverseLab(fs.readFileSync(path.join(__dirname,'../index.html'),'utf8'),baseline,require('./physics_self_play.cjs').createLab);
function replaceOnce(source,before,after){
 const i=source.indexOf(before);assert(i>=0 && source.indexOf(before,i+before.length)===-1,`Nonunique hook: ${before}`);
 return source.slice(0,i)+after+source.slice(i+before.length);
}
function shadow(flight,delay,settle=false,plant=false){
 let source=replaceOnce(workerSource,'targetDepth:forecast.target.z,travel:forecast.travel','targetDepth:forecast.target.z,flightRange:dist(forecast.from,forecast.target),travel:forecast.travel');
 if(flight){
  source=replaceOnce(source,'function leadThrow(from,type,at,routeAt,arm,maxZ,weather=',`function leadThrow(from,type,at,routeAt,arm,maxZ,weather){
   const args=[from,type,at,routeAt,arm,maxZ,weather],original=solveFlight(...args);
   if(type!=='lob'||original.travel!==1.08)return original;
   const floor=mix(.84,1.08,cl((dist(from,original.target)-12)/13,0,1));
   if(floor>=1.08)return original;
   const shorter=solveFlight(...args,floor);
   return shorter.travel<original.travel-1e-6?shorter:original;
  }
  function solveFlight(from,type,at,routeAt,arm,maxZ,weather=`);
  source=replaceOnce(source,"weather='clear'){\n const multiplier","weather='clear',flightFloor=null){\n const multiplier");
  source=replaceOnce(source,'minT={bullet:.22,touch:.65,lob:1.08}[type]','minT=flightFloor??{bullet:.22,touch:.65,lob:1.08}[type]');
 }
 if(delay)source=replaceOnce(source,'delay+=assignmentPenalty+depthPenalty;', 'delay+=assignmentPenalty+depthPenalty+.12;');
 if(settle){
  source=replaceOnce(source,'let cleanWaitUntil=null,routineWaitStart=null;', 'let cleanWaitUntil=null,routineWaitStart=null,waitedNear=false;');
  source=replaceOnce(source,'    if(!stillClosing&&!routineWait){',`    if(!stillClosing&&!routineWait){
    if(cleanWindow&&!waitedNear&&nearest>=3&&reach>1.05&&elapsed+DT<=e.travel&&e.height(elapsed+DT)>=1.05&&e.height(elapsed+DT)<=3.05){
     const ballNext=ballAt(e,elapsed+DT),receiverNext=P(receiver.x+DT*receiver.vx,receiver.z+DT*receiver.vz),nextReach=dist(ballNext,receiverNext);
     const nextSep=Math.min(...defenders.map(d=>dist(P(d.x+DT*d.vx,d.z+DT*d.vz),receiverNext)));
     if(nextSep>=3&&nextReach<=.90&&reach-nextReach>=.20){waitedNear=true;}
     else waitedNear=null;
     if(waitedNear===true)deferAttempt=true;
    }`);
  source=replaceOnce(source,'    if(!stillClosing&&!routineWait){','    let deferAttempt=false;\n    if(!stillClosing&&!routineWait){');
  source=replaceOnce(source,'    if(cleanWindow)chance=routineCatchChance', '    if(!deferAttempt){if(cleanWindow)chance=routineCatchChance');
  source=replaceOnce(source,"height:z};\n    }\n   }\n  }\n  if(z<=0", "height:z};}\n    }\n   }\n  }\n  if(z<=0");
 }
 if(plant)source=replaceOnce(source,'   acc=18*defenderTurnFactor(p,target);',`   acc=18*defenderTurnFactor(p,target);
   const running=Math.hypot(p.vx,p.vz),gap=dist(p,target);
   if(running>=5&&gap>=1&&p.vx*(target.x-p.x)+p.vz*(target.z-p.z)<=-.5*running*gap){
    target=P(p.x,p.z);through=0;acc=18;
   }`);
 const mod=new Module(workerPath,module);mod.filename=workerPath;mod.paths=module.paths;mod._compile(source,workerPath);return mod.exports;
}
const seen=['Cover 1','Cover 2','Cover 3','Cover 4'];
function inputs(split){
 if(split==='development')return [278181,315615].flatMap(seed=>Array.from({length:24},(_,i)=>fixture(i,seed)));
 const lab=makeLab(), prefix=split==='settle'?'short-flight-fresh-settle:20261217:':split==='plant'?'defender-plant-fresh:20261217:':'short-flight-holdout:20261217:';return Array.from({length:64},(_,i)=>lab.input(lab.scenario(prefix+i,true),seen[i%seen.length]));
}
function audit(split){
 const variants=split==='settle'?{baseline:shadow(false,false),settle:shadow(false,false,true)}:split==='plant'?{baseline:shadow(false,false),plant:shadow(false,false,false,true)}:{baseline:shadow(false,false),flight:shadow(true,false),delay:shadow(false,true),both:shadow(true,true)},groups={},examples={};let releases=0,unavailable=0,throws=0,changedFlight=0,newCrossovers=0,baselineCrossovers=0,deepChanges=0,maxDefGain=0,settleChanged=0,settleLostRoutine=0,settleNewPicks=0;
 const bin=(name,a,b)=>{
  const g=groups[name]??={n:0,changedTravel:0,ms:0,complete:[0,0],pick:[0,0],forecast:[0,0],contact:[0,0],offTarget:[0,0],unreachable:[0,0],pairedAttempts:0,separation:0,successFlip:0,failureFlip:0};
  g.n++;let d=b.diagnostics,x=a.diagnostics;g.ms+=1000*(d.travel-x.travel);g.changedTravel+=Number(d.travel!==x.travel);
  for(const [i,c] of [a,b].entries()){g.complete[i]+=Number(c.result==='COMPLETE');g.pick[i]+=Number(c.result==='INTERCEPTION');g.forecast[i]+=c.catchChance;g.contact[i]+=Number(!!c.contact);g.offTarget[i]+=Number(c.offTarget);g.unreachable[i]+=Number(!c.diagnostics.forecastReachable);}
  if(d.actualAttempt&&x.actualAttempt){g.pairedAttempts++;g.separation+=d.actualAttempt.separation-x.actualAttempt.separation;maxDefGain=Math.max(maxDefGain,Math.abs(d.actualAttempt.separation-x.actualAttempt.separation));}
  g.successFlip+=Number(a.result!=='COMPLETE'&&b.result==='COMPLETE');g.failureFlip+=Number(a.result==='COMPLETE'&&b.result!=='COMPLETE');
 };
 for(const input of inputs(split))for(const release of [1.25,1.75]){
  const job={kind:'throw-probe',release,diagnostics:true},rows=Object.fromEntries(Object.entries(variants).map(([k,w])=>[k,w.calculateSimulation(input,job)])),a=rows.baseline, legacy=baseline.calculateSimulation(input,job);
  assert.deepEqual({...a,candidates:a.candidates.map(c=>{const {flightRange,...diagnostics}=c.diagnostics;return {...c,diagnostics};})},legacy);
  for(const b of Object.values(rows))assert.deepEqual([b.available,b.contactTime,b.limit,b.candidates.length],[a.available,a.contactTime,a.limit,a.candidates.length]);
  releases++;if(!a.available){unavailable++;continue;}
  for(let j=0;j<a.candidates.length;j++){
   const c=a.candidates[j],d=c.diagnostics,depth=d.targetDepth,clean=d.pressure>=2.5&&d.releaseSeparation>=3;
   throws++; const f=(rows.flight??rows.baseline).candidates[j];if(f.diagnostics.travel!==d.travel){changedFlight++;assert(f.type==='lob');assert(f.diagnostics.travel<=d.travel+1e-6);}
   if(c.type!=='lob'||d.travel===f.diagnostics.travel)assert.deepEqual(c,f);
   if(c.type==='lob'&&depth>=30&&f.diagnostics.travel!==d.travel)deepChanges++;
   if(c.type==='lob'){
    const touch=a.candidates[j-1].diagnostics.travel;baselineCrossovers+=Number(d.travel<=touch);
    newCrossovers+=Number(d.travel>touch&&f.diagnostics.travel<=touch);
   }
   for(const k of Object.keys(rows).filter(k=>k!=='baseline')){
    const n=rows[k].candidates[j];assert.deepEqual([n.type,n.receiver,n.diagnostics.releaseGap,n.diagnostics.releaseSeparation],[c.type,c.receiver,d.releaseGap,d.releaseSeparation]);if(k==='delay'||k==='settle'||k==='plant')assert.equal(n.diagnostics.travel,d.travel);
    if(k==='settle'&&JSON.stringify(c)!==JSON.stringify(n)){settleChanged++;assert(clean && depth>=0 && depth<=18);settleLostRoutine+=Number(c.result==='COMPLETE'&&n.result!=='COMPLETE'&&(d.actualAttempt?.separation??0)>=3);settleNewPicks+=Number(c.result!=='INTERCEPTION'&&n.result==='INTERCEPTION');}
    const depthBin=depth<0?'behind':depth<10?'short':depth<20?'intermediate':depth<30?'long':'deep';
    bin(k+'/all',c,n);if(c.type==='lob')bin(k+'/lob/'+depthBin,c,n);
    if(c.type==='lob'&&clean&&depth>=0&&depth<=18)bin(k+'/clean-lob',c,n);
    if(c.type==='lob'&&d.releaseSeparation<1.5)bin(k+'/tight-lob',c,n);
    if(c.type==='lob'&&c.receiver===1&&input.seedPlay===278183&&release===1.25)examples[k]={baseline:{result:c.result,...d},variant:{result:n.result,...n.diagnostics}};
   }
  }
 }
 for(const g of Object.values(groups)){g.ms=+(g.ms/g.n).toFixed(2);g.forecast=g.forecast.map(v=>+(v/g.n).toFixed(4));g.separation=g.pairedAttempts?+(g.separation/g.pairedAttempts).toFixed(3):null;}
 return {split,releases,unavailable,throws,changedFlight,newCrossovers,baselineCrossovers,deepChanges,settleChanged,settleLostRoutine,settleNewPicks,groups,examples};
}
module.exports={audit};
if(require.main===module)console.log(JSON.stringify(audit(process.argv[2]||'development'),null,2));
