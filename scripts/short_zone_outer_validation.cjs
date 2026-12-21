'use strict';
// Appliance-level parity/calibration/geometry validation of frozen setup arm.
// No thresholds below feed into a trajectory, result or random draw.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),Module=require('node:module');
const worker=path.resolve(__dirname,'../engine/simulation-worker.js');
const frozen=path.resolve(__dirname,'short_zone_setup_control.cjs');
const source=fs.readFileSync(frozen,'utf8'),split='const run=[load(raw),load(openReleaseSource()),load(candidate)];';
assert.equal(source.split(split).length,2);
function compile(s,file){
 const m=new Module(file,module);m.filename=file;m.paths=module.paths;m._compile(s,file);return m.exports;
}
const {raw,open,setup}=compile(source.split(split)[0]+'module.exports={raw,open:openReleaseSource(),setup:candidate};',frozen);
function instrument(s){
 const anchor='contactOpportunities.push({defender:d.i,rusher:d.rusher,pickChance:odds.pick,tipChance:odds.tip,outcome:roll<odds.pick?\'pick\':roll<odds.pick+odds.tip?\'tip\':\'miss\'});';
 assert.equal(s.split(anchor).length,2);
 s=s.replace(anchor,anchor+`
 if(e.captureCatchAttempt&&!d.rusher){
  const older=frames[k-2]?.cv[d.i],prior=frames[k-1]?.cv[d.i];
  const d0=visibleBall(e,elapsed-2*DT).p,d1=visibleBall(e,elapsed-DT).p;
  const dx=ball.x-d0.x,dz=ball.z-d0.z,len=Math.hypot(dx,dz)||1;
  const lateral=Math.abs(d.p.vx*dz-d.p.vz*dx)/len;
  const setup=older&&prior?cl((2.15-Math.max(dist(older,d0),dist(prior,d1)))/.90,0,1):0;
  const chest=Math.min(cl((z-.70)/.50,0,1),cl((2.80-z)/.80,0,1));
  const balance=cl((7.5-lateral)/4,0,1),clean=cl((.95-d.d)/.55,0,1);
  contactOpportunities.at(-1).body={elapsed,bodyGap:d.d,height:z,lateral,receiverReach:wrReach,
   factors:[setup,chest,balance,clean],secure:setup*chest*balance*clean};
 }
 `);
 return compile(s,worker).calculateSimulation;
}
const runs=[raw,open,setup].map(instrument),untouched=compile(raw,worker).calculateSimulation;
const strip=c=>({...c,evidence:c.evidence.map(({body,...x})=>x)});
const kinds=['default','open','setup'];
const cohort=()=>({n:0,sumForecast:0,picks:0,brierSum:0,bins:Array.from({length:5},()=>({n:0,expected:0,actual:0}))});
const rec=(g,c)=>{const p=c.pickRisk,y=+(c.result==='INTERCEPTION');g.n++;g.sumForecast+=p;g.picks+=y;g.brierSum+=(p-y)**2;
 const bin=g.bins[Math.min(4,Math.floor(p*20))];bin.n++;bin.expected+=p;bin.actual+=y;
};
const finish=g=>({...g,brier:g.n?g.brierSum/g.n:null,meanForecast:g.n?g.sumForecast/g.n:null,observedRate:g.n?g.picks/g.n:null});
const match=(base,opt)=>{const picks=base.result==='INTERCEPTION';
 const body=base.evidence?.find(r=>r.defender===base.contact?.defender&&r.outcome==='pick')?.body;
 return picks?{removed:opt.result!=='INTERCEPTION',body,
  positive:body?.factors.every(x=>x>0)??false,
  strong:body?.factors.every(x=>x>=.5)&&!body.receiverReach}:null;
};
const addPair=(o,a,b)=>{if(a===b)return;o[a+' → '+b]=(o[a+' → '+b]??0)+1;};
for(const f of process.argv.slice(2)){
 const xs=JSON.parse(fs.readFileSync(f,'utf8'));
 const cal=Object.fromEntries(kinds.map(k=>[k,{all:cohort(),eligible:cohort()}]));
 const out={fixtures:xs.length,choices:0,excluded:0,eligible:0,transitions:{open:{},setup:{},setupVsOpen:{}},wide:{},
  bodies:Object.fromEntries(['default','open'].map(k=>[k,{picks:0,removed:0,positive:0,removedPositive:0,strong:0,removedStrong:0,removedCases:[]}])) ,
  lostCatchReceipts:[],massPairs:0,massTransfers:0,cpu:{tested:0,throws:0,parity:0,eligible:0,policyStable:0,changes:{open:{},setup:{}}}};
 for(const x of xs) {
  for(const release of [.82,1.19,1.55,2.07]){
   const j={kind:'throw-probe',release,diagnostics:true,evidence:true};
   const [a,b,c]=runs.map(r=>r(x,j)),rawProbe=untouched(x,j);assert.equal(a.candidates.length,rawProbe.candidates.length);
   for(const [i,u] of a.candidates.entries()){
    const v=b.candidates[i],w=c.candidates[i],d=u.diagnostics;
    assert.deepEqual(strip(u),rawProbe.candidates[i]);
    const eligible=!x.extended&&!['Cover 0 blitz','Cover 1','Cover 2 Man','Cover 1 Robber'].includes(x.s[5])&&u.type!=='bullet'&&d.targetDepth>=0&&d.targetDepth<=18&&d.pressure>=2.5&&d.releaseSeparation>=3;
    out.choices++;
    [u,v,w].forEach((r,k)=>rec(cal[kinds[k]].all,r));
    if(!eligible){assert.deepEqual(u,v);assert.deepEqual(u,w);out.excluded++;continue;}
    out.eligible++;[u,v,w].forEach((r,k)=>rec(cal[kinds[k]].eligible,r));
    for(const old of v.evidence){
     if(!old.body)continue;
     const next=w.evidence.find(n=>n.defender===old.defender&&n.body&&JSON.stringify(n.body)===JSON.stringify(old.body));
     if(!next)continue;
     assert(Math.abs(old.pickChance+old.tipChance-next.pickChance-next.tipChance)<1e-12);
     out.massPairs++;out.massTransfers+=+(old.pickChance!==next.pickChance);
    }
    addPair(out.transitions.open,u.result,v.result);addPair(out.transitions.setup,u.result,w.result);addPair(out.transitions.setupVsOpen,v.result,w.result);
    if(d.forecastAttempt?.separation>=4.5)addPair(out.wide,u.result,w.result);
    const info={day:x.day,snap:x.snap,concept:x.s[0],cover:x.s[5],type:u.type,receiver:u.receiver,release,depth:d.targetDepth,releaseGap:d.releaseSeparation,forecastGap:d.forecastAttempt?.separation??null};
    if(u.result==='COMPLETE'&&w.result!=='COMPLETE')out.lostCatchReceipts.push({...info,result:w.result,
      actualGaps:[d.actualAttempt?.separation??null,w.diagnostics.actualAttempt?.separation??null],contacts:[u.contact,w.contact],offTarget:u.offTarget});
    for(const [name,r] of [['default',u],['open',v]]){
     const k=match(r,w);if(!k)continue;const g=out.bodies[name];g.picks++;g.removed+=+k.removed;
     g.positive+=+k.positive;g.removedPositive+=+(k.positive&&k.removed);
     g.strong+=+(k.strong??false);g.removedStrong+=+Boolean(k.strong&&k.removed);
     if(k.removed)g.removedCases.push({...info,from:r.result,to:w.result,...k});
    }
   }
  }
  // Replay the CPU's chosen exact release/receiver/type through the fixed manual
  // throw probe in each arm, not a GUI/device substitute. No windup or escape study.
  for(const policy of ['balanced','quick','vertical']){
   const job={kind:'agent-snap',policy,readModel:'arrival-v1',diagnostics:true};
   const cpu=runs.map(r=>r(x,job));out.cpu.tested++;
   for(const p of cpu.slice(1))assert.deepEqual([p.release,p.target,p.passType,p.pocketLimit,p.contactTime],[cpu[0].release,cpu[0].target,cpu[0].passType,cpu[0].pocketLimit,cpu[0].contactTime]);
   out.cpu.policyStable++;
   if(cpu[0].target<0||cpu[0].release===null)continue;
   out.cpu.throws++;
   for(const [i,p] of cpu.entries()){
    const attempt=runs[i](x,{kind:'throw-probe',release:p.release,diagnostics:true,evidence:true}).candidates.find(t=>t.receiver===p.target&&t.type===p.passType);
    assert(attempt);assert.equal(attempt.result,p.result);
    assert.deepEqual(attempt.contact,p.passContact);
    if(i===0){
     const d=attempt.diagnostics;
     if(!x.extended&&!['Cover 0 blitz','Cover 1','Cover 2 Man','Cover 1 Robber'].includes(x.s[5])&&attempt.type!=='bullet'&&d.targetDepth>=0&&d.targetDepth<=18&&d.pressure>=2.5&&d.releaseSeparation>=3)out.cpu.eligible++;
    }
    out.cpu.parity++;
   }
   addPair(out.cpu.changes.open,cpu[0].result,cpu[1].result);addPair(out.cpu.changes.setup,cpu[0].result,cpu[2].result);
  }
 }
 out.calibration=Object.fromEntries(Object.entries(cal).map(([k,v])=>[k,{all:finish(v.all),eligible:finish(v.eligible)}]));
 console.log(JSON.stringify(out,null,2));
}
