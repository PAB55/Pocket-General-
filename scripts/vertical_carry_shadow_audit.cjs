'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),Module=require('node:module'),crypto=require('node:crypto');
const cloud=process.argv.includes('--cloud');
const {patch}=require(cloud?'./cloud_handoff_shadow.cjs':'./vertical_carry_shadow.cjs'),{createDiverseLab}=require('./diverse_physics_lab.cjs'),{createLab}=require('./physics_self_play.cjs');
const root=path.resolve(__dirname,'..'),file=path.join(root,'engine/simulation-worker.js'),src=fs.readFileSync(file,'utf8');
function load(code){
 const anchor='diagnostics:{pressure,releaseSeparation:';
 assert.equal(code.split(anchor).length,2);
 code=code.replace('const candidates=[],from=qb(at),pressure=pocketSpace(at);','const candidates=[],from=qb(at),pressure=pocketSpace(at),probeFrame=frameAt(at);');
 code=code.replace(anchor,`diagnostics:{pressure,deepAhead:probeFrame.cv.some((d,j)=>deepRole(s[5],j,probeFrame.cv.length)&&d.z>=probeFrame.rx[i].z-.5),releaseSeparation:`);
 const m=new Module(file,module);m.filename=file;m.paths=Module._nodeModulePaths(path.dirname(file));m._compile(code,file);return m.exports;
}
const before=load(src),after=load(patch(src)),lab=createDiverseLab(fs.readFileSync(path.join(root,'index.html'),'utf8'),before,createLab);
const seeds=['roof-holdout-dec17-ae0','roof-holdout-dec17-f91'],schemes=cloud?['Cover 2','Cover 2','Cover 2','Cover 3']:['Cover 2','Cover 3','Cover 4','Cover 1','Cover 0 blitz','Cover 2 Man'];
const n=Number(process.argv[2]||180),releases=[1.1,1.7,2.3,2.9],policies=['quick','balanced','vertical','patient'];
const stats=()=>({attempts:0,comp:0,inc:0,picks:0,other:0,depthSum:0});
const tallies=()=>({'<20':stats(),'20–29':stats(),'30+':stats(),'no pass':stats()});
const m=()=>({cases:0,same:0,base:stats(),candidate:stats(),lostCompletions:0,gainedCompletions:0,newPicks:0,lostPicks:0});
const band=d=>!Number.isFinite(d)?'no pass':d<20?'<20':d<30?'20–29':'30+';
function record(row,c,d){
 row.attempts++;row[c.result==='COMPLETE'?'comp':c.result==='INTERCEPTION'?'picks':c.result==='INCOMPLETE'?'inc':'other']++;
 if(Number.isFinite(d))row.depthSum+=d;
}
function compare(cell,x,y,h){
 cell.cases++;record(cell.base,x,h);record(cell.candidate,y,h);cell.same+=Number(x.result===y.result);
 cell.lostCompletions+=Number(x.result==='COMPLETE'&&y.result!=='COMPLETE');cell.gainedCompletions+=Number(y.result==='COMPLETE'&&x.result!=='COMPLETE');
 cell.newPicks+=Number(x.result!=='INTERCEPTION'&&y.result==='INTERCEPTION');cell.lostPicks+=Number(y.result!=='INTERCEPTION'&&x.result==='INTERCEPTION');
}
const result={arm:cloud?'Cover 2 cloud handoff':'sustain vertical cushion',design:{scenariosPerSplit:n,schemes,releases,policies,enabledSchemes:cloud?['Cover 2']:schemes.slice(0,3),
 unchanged:'Fixed receiver, trajectory, release, target depth, flight duration, placement RNG and protection. Split before outcomes. Practice and unsupported scheme controls must match exactly.',
 gate:{deepMinCasesEach:150,deepReductionMinEach:.03,shortAbsoluteCompletionDriftMaxEach:.01,
 clearlyBeatenMustNotLoseCompletion:true},
 separation:'Beaten receiver: no baseline deep defender at receiver depth at release, at least 3 yd release separation, and at least 3.6 yd at the forecasted catch. All three required; do not select by actual result.',
 workerSHA256:crypto.createHash('sha256').update(src).digest('hex')},splits:{}};
for(const seed of seeds){
 const r=result.splits[seed]={fixed:{'<20':m(),'20–29':m(),'30+':m()},beaten:m(),genuineClear:m(),
   unchangedSchemeAttempts:0,practiceControlAttempts:0,collapsed30Plus:0,newlyOpen30Plus:0,
   openWindows:0,cpu:{base:tallies(),candidate:tallies(),changedChoice:0,changedOutcomes:0,sameDepthBand:0}};
 for(let i=0;i<n;i++){
  const scheme=schemes[i%schemes.length],eligible=cloud?scheme==='Cover 2':i%schemes.length<3;
  const v=lab.input(lab.scenario(seed+':'+i,true),scheme);
  if(eligible&&i<15){
   const practice={...v,campaign:false,[scheme==='Cover 2'?'practiceCoverTwo':'practiceCoverThree']:true,
    scenarioInfo:{...v.scenarioInfo,[scheme==='Cover 2'?'practiceCoverTwo':'practiceCoverThree']:true}};
   const job={kind:'throw-probe',release:1.7,diagnostics:true};
   const x=before.calculateSimulation(practice,job),y=after.calculateSimulation(practice,job);
   assert.deepEqual(x,y);r.practiceControlAttempts+=x.candidates.length;
  }
  for(const release of releases){
   const job={kind:'throw-probe',release,diagnostics:true},x=before.calculateSimulation(v,job),y=after.calculateSimulation(v,job);
   assert.equal(x.contactTime,y.contactTime);assert.equal(x.limit,y.limit);assert.equal(x.available,y.available);
   if(!x.available)continue;
   assert.equal(x.candidates.length,y.candidates.length);
   if(!eligible){assert.deepEqual(x,y);r.unchangedSchemeAttempts+=x.candidates.length;continue;}
   r.openWindows++;
   for(let j=0;j<x.candidates.length;j++){
    const a=x.candidates[j],b=y.candidates[j],da=a.diagnostics,db=b.diagnostics,d=da.targetDepth;
    assert.equal(a.receiver,b.receiver);assert.equal(a.type,b.type);assert.equal(a.offTarget,b.offTarget);
    for(const k of ['targetDepth','travel','executionChance','pressure','releaseGap'])assert.equal(da[k],db[k]);
    const cell=band(d);compare(r.fixed[cell],a,b,d);
    if(cell!=='30+')continue;
    const sep=da.forecastAttempt?.separation;
    if(!da.deepAhead&&da.releaseSeparation>=3&&sep>=3.6)compare(r.beaten,a,b,d);
    if(da.releaseSeparation>=4&&sep>=4&&da.forecastAttempt.reach<=.85)compare(r.genuineClear,a,b,d);
    r.collapsed30Plus+=Number(sep>=3.6&&db.forecastAttempt?.separation<=1.4);
    r.newlyOpen30Plus+=Number(sep<=1.4&&db.forecastAttempt?.separation>=3.6);
   }
  }
  for(const policy of policies){
   const job={kind:'agent-snap',policy,diagnostics:true},a=before.calculateSimulation(v,job),b=after.calculateSimulation(v,job);
   assert.equal(a.contactTime,b.contactTime);assert.equal(a.pocketLimit,b.pocketLimit);
   if(!eligible)assert.deepEqual(a,b);
   record(r.cpu.base[band(a.intendedAir)],a,a.intendedAir);record(r.cpu.candidate[band(b.intendedAir)],b,b.intendedAir);
   r.cpu.changedChoice+=Number(a.target!==b.target||a.passType!==b.passType||a.release!==b.release);
   r.cpu.changedOutcomes+=Number(a.result!==b.result);
   r.cpu.sameDepthBand+=Number(band(a.intendedAir)===band(b.intendedAir));
  }
 }
 const d=r.fixed['30+'],s=r.fixed['<20'],g=result.design.gate;
 r.gates={deepVolume:d.cases>=g.deepMinCasesEach,
   deepReduction:(d.base.comp-d.candidate.comp)/Math.max(1,d.cases),
   shortDrift:(s.candidate.comp-s.base.comp)/Math.max(1,s.cases),
   noBeatenLoss:r.beaten.lostCompletions===0,noGenuineClearLoss:r.genuineClear.lostCompletions===0};
 r.passes=r.gates.deepVolume&&r.gates.deepReduction>=g.deepReductionMinEach&&Math.abs(r.gates.shortDrift)<=g.shortAbsoluteCompletionDriftMaxEach&&r.gates.noBeatenLoss&&r.gates.noGenuineClearLoss;
}
result.passes=Object.values(result.splits).every(s=>s.passes);
console.log(JSON.stringify(result,null,2));
