'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const input=process.argv[2];assert(input,'Pass the V6.95 baseline worker path');
const base=require(path.resolve(input)),candidate=require('../engine/simulation-worker.js');
const lab=require('./diverse_physics_lab.cjs').createDiverseLab(fs.readFileSync(path.join(__dirname,'../index.html'),'utf8'),base,require('./physics_self_play.cjs').createLab);
const s=['Cover 0 blitz','Cover 1','Cover 2 Man','Cover 2','Cover 3','Cover 6'],r={pairs:0,checkSame:0,deep:0,changed:0};
for(let i=0;i<96;i++){
 const scheme=s[i%s.length],x=lab.input(lab.scenario('locked-short-scope:13170993:'+i,true),scheme);
 for(const release of [1.25,1.75]){
  const job={kind:'throw-probe',release,diagnostics:true,evidence:true},a=base.calculateSimulation(x,job),b=candidate.calculateSimulation(x,job);
  assert.deepEqual([a.available,a.contactTime,a.limit,a.candidates.length],[b.available,b.contactTime,b.limit,b.candidates.length]);
  for(let j=0;j<a.candidates.length;j++){
   const u=a.candidates[j],w=b.candidates[j],depth=u.diagnostics.targetDepth;
   assert.deepEqual([u.receiver,u.type,u.offTarget,depth,u.diagnostics.releaseSeparation,u.diagnostics.travel,u.diagnostics.executionChance],[w.receiver,w.type,w.offTarget,w.diagnostics.targetDepth,w.diagnostics.releaseSeparation,w.diagnostics.travel,w.diagnostics.executionChance]);
   r.pairs++;r.deep+=Number(depth>=30);
   if(depth<0||depth>18||i%s.length>=3){assert.deepEqual(u,w);r.checkSame++;}
   else r.changed+=Number(u.result!==w.result);
  }
 }
}
assert(r.deep>=40&&r.changed>=1);
console.log(JSON.stringify(r));
