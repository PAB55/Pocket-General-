'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{fixture}=require('./open_pocket_audit.cjs');
const root=path.join(__dirname,'..'),worker=fs.readFileSync(path.join(root,'engine/simulation-worker.js'),'utf8');
const web=fs.readFileSync(path.join(root,'index.html'),'utf8');
const grab=s=>s.match(/^function routineCatchChance\([^]*?^}/m)?.[0];
const newer=grab(worker),past=newer.replace(/^ const standard=[^]*?^ return standard[^\n]*$/m,' return chance+Math.max(0,target-chance)*shape;');
assert.equal(newer,grab(web),'Worker and browser fallback differ');
assert.notEqual(past,newer);
const load=s=>{const m={exports:{}};new Function('module',s)(m);return m.exports};
const before=load(worker.replace(newer,past)),after=load(worker);
const f=new Function('const cl=(v,l,h)=>Math.max(l,Math.min(h,v));'+newer+';return routineCatchChance')();
assert.equal(f(.70,6,.6,1.8,75),.975);
assert(f(.70,6,.6,1.8,65)<f(.70,6,.6,1.8,85));
for(const [sep,reach,h] of [[2,.6,1.8],[6,1.3,1.8],[6,.7,2.8],[6,.7,.8]])assert.equal(f(.70,sep,reach,h,75),.70);
const inWindow=x=>x&&x.separation>4.5&&x.reach<.85&&x.height>1.15&&x.height<2.30;
function run(inputs){
 const r={probes:0,throws:0,improved:0,changedControl:0,changedForecasts:0,eligibleArrival:0,oldDrops:0,newDrops:0,interceptions:0,changes:[]};
 for(const b of inputs)for(const release of [.82,1.19,1.74]){
  const job={kind:'throw-probe',release,diagnostics:true},p=before.calculateSimulation(b,job),q=after.calculateSimulation(b,job);
  assert.deepEqual({...p,candidates:[]},{...q,candidates:[]});
  r.probes++;assert.equal(p.candidates.length,q.candidates.length);
  for(let j=0;j<p.candidates.length;j++){
   const a=p.candidates[j],c=q.candidates[j],m=a.diagnostics,n=c.diagnostics,x=m.actualAttempt,y=n.actualAttempt;
   r.throws++;r.interceptions+=Number(a.result==='INTERCEPTION');
   assert.equal(a.offTarget,c.offTarget);assert.equal(a.pickRisk,c.pickRisk);
   assert.equal(a.result==='INTERCEPTION',c.result==='INTERCEPTION');
   assert.equal(m.executionChance,n.executionChance);assert.equal(m.targetDepth,n.targetDepth);
   assert.deepEqual(a.contact,c.contact);
   const sameGeometry=(x,y)=>assert.deepEqual(x&&[x.elapsed,x.reach,x.separation,x.height],y&&[y.elapsed,y.reach,y.separation,y.height]);
   sameGeometry(x,y);sameGeometry(m.forecastAttempt,n.forecastAttempt);
   const clean=b.difficulty>1.05&&(!b.extended||b.side!==0&&b.scenarioInfo.playerRollout&&release>=b.ex)&&m.pressure>=2.5&&m.targetDepth>=0&&m.targetDepth<=18&&m.releaseSeparation>=3;
   if(clean&&inWindow(m.forecastAttempt))assert(c.catchChance>=a.catchChance);else assert.equal(c.catchChance,a.catchChance);
   r.changedForecasts+=Number(c.catchChance>a.catchChance);
   if(clean&&!a.offTarget&&inWindow(x)){
    r.eligibleArrival++;r.oldDrops+=Number(m.deadReason==='DROPPED PASS');r.newDrops+=Number(n.deadReason==='DROPPED PASS');
    assert(y.chance>=x.chance);
   }else {
    if(a.result!==c.result)r.changedControl++;
    assert.deepEqual([a.result,m.deadReason,x],[c.result,n.deadReason,y]);
   }
   if(a.result!==c.result){
    assert.equal(m.deadReason,'DROPPED PASS');assert.equal(c.result,'COMPLETE');
    r.improved++;
    if(r.changes.length<12)r.changes.push({seed:b.seedPlay,scenario:b.s[0],release,receiver:a.receiver,pass:a.type,before:x.chance,after:y.chance});
   }
  }
 }
 assert.equal(r.changedControl,0);
 return r;
}
for(const seed of [85773891,96127681,60064217]){
 const inputs=Array.from({length:64},(_,i)=>{
  const b=fixture(i,seed);
  if(i%7===1){b.extended=true;b.ex=.62;b.side=i%2?1:-1;b.scenarioInfo.playerRollout=true;}
  if(i%13===2)b.difficulty=1;
  b.RECEIVERS[1][2]=[65,75,85][i%3];
  return b;
 });
 console.log(JSON.stringify({seed,...run(inputs)}));
}
if(process.argv[2])console.log(JSON.stringify({daily:true,...run(JSON.parse(fs.readFileSync(process.argv[2],'utf8')))}));
