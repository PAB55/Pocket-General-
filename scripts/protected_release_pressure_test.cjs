'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {fixture}=require('./open_pocket_audit.cjs');
const source=fs.readFileSync(path.join(__dirname,'../engine/simulation-worker.js'),'utf8');
const load=s=>{const m={exports:{}};new Function('module',s)(m);return m.exports;};
const old=load(source.replace('const releaseGap=protectedReleaseGap(e.release,e.pressure);','const releaseGap=e.pressure;').replace('releaseGap:protectedReleaseGap(at,pressure)','releaseGap:pressure'));
const next=load(source);
const helper=source.slice(source.indexOf('function protectedReleaseGap('),source.indexOf('function releaseAccuracy('));
const find=new Function('frameAt','difficulty','scenarioInfo','isBlocker',
 `const dist=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z),qb=()=>({x:0,z:0}); function lane(p,a,b){let x=b.x-a.x,z=b.z-a.z,t=((p.x-a.x)*x+(p.z-a.z)*z)/(x*x+z*z||1);return t>.15&&t<.85?Math.hypot(p.x-a.x-t*x,p.z-a.z-t*z):99;} ${helper};return protectedReleaseGap;`);
const f=(ol,ru=[{x:0,z:1.8}])=>({ol,ru,rx:[]});
const block={x:0,z:1.04},outside={x:1.4,z:1.04};
const held=find(()=>f([block]),1.13,{},()=>false);
assert.equal(held(1,1.8),2.2);
assert.equal(find(at=>f([at>.95?block:outside]),1.13,{},()=>false)(1,1.8),1.8,'Do not credit a protector just entering the lane.');
assert.equal(find(()=>f([block],[{x:0,z:1.8},{x:1.9,z:0}]),1.13,{},()=>false)(1,1.8),1.9,'Nearby free rusher still counts.');
assert.equal(find(()=>f([block]),1.13,{tracking:{}},()=>false)(1,1.8),1.8);
assert.equal(find(()=>f([{x:0,z:.36}],[{x:0,z:.8}]),1.13,{},()=>false)(1,.8),.8,'Contact range never gets relief.');
const counts={};
for(const seed of [572021,934121]){
 const out=counts[seed]={passOptions:0,shielded:0,accuracyChanged:0,oldOff:0,newOff:0,oldCmp:0,newCmp:0,oldInt:0,newInt:0,missGain:0,missLoss:0,pocket:0,roll:0};
 for(let i=0;i<36;i++){
  const base=fixture(i,seed);
  if(i%3===1){base.extended=true;base.ex=.85;base.side=i%2?1:-1;base.scenarioInfo.playerRollout=true;}
  if(i%12===0)base.difficulty=1;
  const live=old.calculateSimulation(base);
  const chosen=[.85,1.3,1.9,2.35,Math.max(.5,live.limit-.18),Math.max(.5,live.limit-.06)];
  for(const release of new Set(chosen)){
   const job={kind:'throw-probe',release,diagnostics:true};
   const u=old.calculateSimulation(base,job),v=next.calculateSimulation(base,job);
   assert.equal(u.contactTime,v.contactTime);assert.equal(u.limit,v.limit);
   for(let j=0;j<u.candidates.length;j++){
    out.passOptions++;
    const a=u.candidates[j],b=v.candidates[j],g=a.diagnostics,h=b.diagnostics;
    assert.equal(g.pressure,h.pressure);assert.equal(g.targetDepth,h.targetDepth);assert.equal(g.travel,h.travel);
    if(h.releaseGap>g.pressure+1e-8){
     assert(g.pressure>=.92&&g.pressure<2.2);
     assert(h.releaseGap<=2.2&&h.releaseGap-g.pressure<=.55+1e-8);
     assert(h.executionChance>=g.executionChance);
     out.shielded++;out[base.extended?'roll':'pocket']++;
     out.accuracyChanged+=h.executionChance>g.executionChance;
     out.oldOff+=a.offTarget;out.newOff+=b.offTarget;
     out.oldCmp+=a.result==='COMPLETE';out.newCmp+=b.result==='COMPLETE';
     out.oldInt+=a.result==='INTERCEPTION';out.newInt+=b.result==='INTERCEPTION';
     out.missGain+=a.offTarget&&!b.offTarget;out.missLoss+=!a.offTarget&&b.offTarget;
    }else assert.deepEqual(a,b,'An unshielded throw must be byte-identical.');
   }
  }
 }
}
assert(Object.values(counts).every(g=>g.shielded>0&&g.accuracyChanged>0&&g.missLoss===0));
console.log(JSON.stringify({scope:'Paired synthetic throws at fixed windows and near existing pocket closure; not real rates.',counts},null,2));
