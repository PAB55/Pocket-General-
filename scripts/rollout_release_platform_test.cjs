'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {fixture}=require('./open_pocket_audit.cjs');
const source=fs.readFileSync(path.join(__dirname,'../engine/simulation-worker.js'),'utf8');
const load=s=>{const m={exports:{}};new Function('module',s)(m);return m.exports;};
const previous=source.replace(/\/\/ A manual rollout[^]*?\nfunction releaseAccuracy\(/,'function releaseAccuracy(')
 .replace('(.060*offPlatform)-longBullet','(offPlatform?.060:0)-longBullet').replace('releaseMovement(e.release),e.type,difficulty','extended&&side!==0,e.type,difficulty');
assert.notEqual(previous,source);
const stock=load(previous),newer=load(source);
const out={};
for(const seed of [380021,617011]){
 for(let i=0;i<40;i++){
  const b=fixture(i,seed),ex=[.65,1.05,1.45][i%3],side=(i%2?1:-1);
  const variants={pocket:b,climb:{...b,extended:true,ex,side:0},legacyRoll:{...b,extended:true,ex,side},manual:{...b,extended:true,ex,side,scenarioInfo:{...b.scenarioInfo,playerRollout:true}}};
  for(const [key,input] of Object.entries(variants)){
   for(const delta of [.00,.12,.42,.85]){
    const job={kind:'throw-probe',release:ex+delta,diagnostics:true},a=stock.calculateSimulation(input,job),r=newer.calculateSimulation(input,job);
    assert.equal(a.limit,r.limit);assert.equal(a.contactTime,r.contactTime);
    const k=key+'/'+delta,g=out[k]??={throws:0,unavailable:0,changed:0,stockCmp:0,newCmp:0,oldInt:0,newInt:0,stockMiss:0,newMiss:0,meanAccuracyChange:0};
    if(!a.available){g.unavailable++;continue;}
    for(let j=0;j<a.candidates.length;j++){
     const before=a.candidates[j],after=r.candidates[j],deltaAcc=after.diagnostics.executionChance-before.diagnostics.executionChance;
     assert.equal(before.diagnostics.targetDepth,after.diagnostics.targetDepth);
     assert.equal(before.diagnostics.travel,after.diagnostics.travel);
     g.throws++;g.changed+=deltaAcc>1e-12;g.meanAccuracyChange+=deltaAcc;
     g.stockCmp+=before.result==='COMPLETE';g.newCmp+=after.result==='COMPLETE';
     g.oldInt+=before.result==='INTERCEPTION';g.newInt+=after.result==='INTERCEPTION';
     g.stockMiss+=before.offTarget;g.newMiss+=after.offTarget;
     if(key!=='manual'||delta>=.42)assert.deepEqual(before,after);
     else assert(deltaAcc>=-1e-12&&deltaAcc<=.06+1e-12);
    }
   }
  }
 }
}
for(const row of Object.values(out))if(row.throws)row.meanAccuracyChange/=row.throws;
assert(out['manual/0'].changed>0&&out['manual/0.12'].changed>0);
console.log(JSON.stringify({scope:'Fixed, matched synthetic throws, not live player data',out},null,2));
