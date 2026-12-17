'use strict';
// Offline instrumentation and paired ablation. Live files remain unchanged.
const assert=require('node:assert/strict'),fs=require('node:fs'),Module=require('node:module');
const filename=require.resolve('../engine/simulation-worker.js'),source=fs.readFileSync(filename,'utf8'),baseline=require(filename);
const lab=require('./diverse_physics_lab.cjs').createDiverseLab(fs.readFileSync(require.resolve('../index.html'),'utf8'),baseline,require('./physics_self_play.cjs').createLab);
const rounds=80,schemes=['Cover 1','Cover 2','Cover 3','Cover 4','Cover 6','Cover 2 Man','Tampa 2','Cover 0 blitz'];
const dt=1/60, horizons=[18,36,54];
function replace(source,before,after){
 const i=source.indexOf(before);assert(i>=0&&source.indexOf(before,i+before.length)<0,`Audit hook not unique: ${before}`);
 return source.slice(0,i)+after+source.slice(i+before.length);
}
function instrument(mode){
 let s=replace(source,'candidates.push({receiver:i,type,pickRisk:forecast.forecastRisk',`candidates.push({closing:(()=>{
 const observed=capturePlayers(at),receiver=observed.rx[i],chosen=observed.cv.map((d,j)=>({d,j,gap:dist(d,receiver)})).sort((a,b)=>a.gap-b.gap)[0];
 const {d,j,gap}=chosen,target=actual.intendedTarget??actual.target,speed=Math.hypot(d.vx,d.vz),range=dist(d,target),alignment=(d.vx*(target.x-d.x)+d.vz*(target.z-d.z))/Math.max(.1,speed*range);
 const walk=actual.airFrames,progress=walk.map(f=>dist(f.cv[j],target)),stopped=actual.passContact?.at??Infinity;
 return {speed,range,gap,alignment,defender:j,visibilityTicks:actual.visibilityTicks??0,forecastVisibilityTicks:forecast.visibilityTicks??0,reaction:actual.reactions.some(r=>r.i===j),frames:[18,36,54].map(k=>{
  if(k>=walk.length||k*DT>=stopped)return null;
  const f=walk[k],p=f.cv[j],r=f.rx[i],before=walk[k-1].cv[j];
  return {receiverSep:dist(p,r),targetProgress:range-progress[k],displacement:dist(p,d),speed:dist(before,p)/DT};
 })};
 })(),receiver:i,type,pickRisk:forecast.forecastRisk`);
 if(mode===true)s=replace(s,"key==='cv'&&reactionMap.has(i)&&elapsed>=reactionMap.get(i).delay","key==='cv'&&false&&reactionMap.has(i)&&elapsed>=reactionMap.get(i).delay");
 if(mode==='short-preview')s=replace(s,'lead=Math.min(remaining+.09,.24+elapsed*.72);','lead=Math.min(remaining+.09,.32,.24+elapsed*.72);');
 if(mode==='man-visibility'){
  s=replace(s,'return {i,d:range,delay,speed,weight:', 'return {i,d:range,delay,speed,manFacingAway:manLocked&&Math.hypot(vx,vz)>=3&&eyesAway>=.55,weight:');
  s=replace(s,'lead=Math.min(remaining+.09,.24+elapsed*.72);target=ballAt(e,Math.min(e.travel,seen+lead));',
    `lead=Math.min(remaining+.09,.24+elapsed*.72);
    if(react.manFacingAway&&elapsed<react.delay+.30&&lead>.32){lead=.32;e.visibilityTicks=(e.visibilityTicks??0)+1;}
    target=ballAt(e,Math.min(e.travel,seen+lead));`);
 }
 const m=new Module(filename,module);m.filename=filename;m.paths=module.paths;m._compile(s,filename);return m.exports;
}
function audit(seed,mode=true){
 const control=instrument(false), noBall=instrument(mode), groups=Object.create(null), outcomes=Object.create(null), counts={legal:0,unavailable:0,throws:0,onTarget:0,allOutcomes:{},comparisonOutcomes:{},violations:0,recordsChanged:0,triggeredActual:0,triggeredForecast:0,zoneParity:0};
 let maxStepSpeed=0;
 function record(key,row){
  const z=groups[key]??={count:0,pursued:0,baseClosure:0,controlClosure:0,baseProgress:0,controlProgress:0,baseDisplacement:0,controlDisplacement:0,pairDeltaSq:0};
  z.count++;z.pursued+=+row.reaction;z.baseClosure+=row.gap-row.live.receiverSep;z.controlClosure+=row.gap-row.blind.receiverSep;
  z.baseProgress+=row.live.targetProgress;z.controlProgress+=row.blind.targetProgress;
  z.baseDisplacement+=row.live.displacement;z.controlDisplacement+=row.blind.displacement;
  z.pairDeltaSq+=(row.blind.receiverSep-row.live.receiverSep)**2;
 }
 for(let i=0;i<rounds;i++){
  const input=lab.input(lab.scenario('defender-closure:'+seed+':'+i,true),schemes[i%schemes.length]);
  for(const release of [1.25,1.75]){
   const job={kind:'throw-probe',release,diagnostics:true},base=control.calculateSimulation(input,job),blind=noBall.calculateSimulation(input,job);
   const {candidates}=base;assert.deepEqual({...base,candidates:candidates.map(({closing,...c})=>c)},baseline.calculateSimulation(input,job));
   assert.deepEqual([base.available,base.limit,base.contactTime,candidates.length],[blind.available,blind.limit,blind.contactTime,blind.candidates.length]);
   if(!base.available){counts.unavailable++;continue;}counts.legal++;
   for(let j=0;j<candidates.length;j++){
    const a=candidates[j],b=blind.candidates[j],d=a.diagnostics,r=a.closing;
    assert.deepEqual([a.receiver,a.type,a.offTarget,d.travel,d.targetDepth,d.releaseSeparation,r.speed,r.range,r.gap,r.alignment],[b.receiver,b.type,b.offTarget,b.diagnostics.travel,b.diagnostics.targetDepth,b.diagnostics.releaseSeparation,b.closing.speed,b.closing.range,b.closing.gap,b.closing.alignment]);
    counts.throws++;counts.allOutcomes[a.result]=(counts.allOutcomes[a.result]??0)+1;counts.comparisonOutcomes[b.result]=(counts.comparisonOutcomes[b.result]??0)+1;
    if(mode==='man-visibility'){
     counts.triggeredActual+=+(b.closing.visibilityTicks>0);counts.triggeredForecast+=+(b.closing.forecastVisibilityTicks>0);
     if(!b.closing.visibilityTicks&&!b.closing.forecastVisibilityTicks)assert.deepEqual(a,b);
     if(['Cover 2','Cover 3','Cover 4','Cover 6','Tampa 2'].includes(input.s[5])){assert.deepEqual(a,b);counts.zoneParity++;}
     const {closing:ac,...ap}=a,{closing:bc,...bp}=b;counts.recordsChanged+=+(JSON.stringify(ap)!==JSON.stringify(bp));
    }
    if(a.offTarget)continue;counts.onTarget++;
    const heading=r.speed<2?'near-stationary':r.alignment>=.5?'toward':r.alignment<=-.5?'away':'across',speed=r.speed>=6?'fast':r.speed>=2?'moving':'stationary',depth=d.targetDepth>=30?'30+':d.targetDepth>=20?'20-29':d.targetDepth>=10?'10-19':d.targetDepth>=0?'0-9':'behind';
    const lane=d.pressure>=2.5&&d.releaseSeparation>=3?'open-clean':d.releaseSeparation<1.5?'tight':'other';
    for(const key of [a.type,depth,lane,`scheme/${input.s[5]}`,`${depth}/${lane}`]){
     const c=outcomes[key]??={n:0,completed:[0,0],picked:[0,0],changed:0};
     c.n++;c.changed+=+(a.result!==b.result);
     for(const [i,q] of [a,b].entries()){c.completed[i]+=+(q.result==='COMPLETE');c.picked[i]+=+(q.result==='INTERCEPTION');}
    }
    for(let h=0;h<horizons.length;h++){
     const live=r.frames[h],blind=b.closing.frames[h];if(!live||!blind)continue;
     const t=horizons[h]*dt,maxAccel=19,upper=r.speed*t+.5*maxAccel*t*(t+dt);
     maxStepSpeed=Math.max(maxStepSpeed,live.speed);
     if(live.displacement>upper+1e-6||blind.displacement>upper+1e-6)counts.violations++;
     const row={reaction:r.reaction,gap:r.gap,live,blind},time=t.toFixed(1);
     record(time+'/all',row);record(time+'/'+heading+'/'+speed,row);record(time+'/depth/'+depth,row);
    }
   }
  }
 }
 assert.equal(counts.violations,0,'One or more audited defenders exceeded the known motion bound');
 for(const g of Object.values(groups)){
  for(const k of ['baseClosure','controlClosure','baseProgress','controlProgress','baseDisplacement','controlDisplacement'])g[k]=+(g[k]/g.count).toFixed(3);
  g.pairedDeltaRMS=+Math.sqrt(g.pairDeltaSq/g.count).toFixed(3);delete g.pairDeltaSq;
 }
 return {seed,treatment:mode===true?"no-airborne-pursuit":mode,rounds,schemes,counts,outcomes,maxObservedStepSpeed:+maxStepSpeed.toFixed(3),groups,scope:'Synthetic coverage-player trajectories; both arms must survive to each fixed elapsed horizon. Not NFL-tracking calibration. No production behavior changed.'};
}
module.exports={audit,instrument};
if(require.main===module)console.log(JSON.stringify(audit(Number(process.argv[2]??20261217),process.argv[3]??true),null,2));
