'use strict';
const fs=require('fs'),path=require('path'),assert=require('node:assert/strict'),root=path.resolve(__dirname,'..'),B=require(process.argv[2]),W=require(root+'/engine/simulation-worker'),lab=require('./diverse_physics_lab.cjs').createDiverseLab(fs.readFileSync(root+'/index.html','utf8'),W,require('./physics_self_play.cjs').createLab);
let cases=0,options=0;
for(let j=0;j<12;j++) for(const style of ['chip','screen','fake','rpo']){
 const q=lab.scenario('short-pocket-nonstandard-control:'+j,true),x=lab.input(q,['Cover 1','Cover 2','Cover 3','Cover 4','Cover 0 blitz','Cover 2 Man'][j%6]);
 x.passStyle=style;
 for(const release of [1.05,1.65]){
  const job={kind:'throw-probe',release,diagnostics:true},a=B.calculateSimulation(x,job),b=W.calculateSimulation(x,job);
  assert.deepEqual(a,b,style+' changed');cases++;options+=a.candidates.length;
 }
}
console.log(JSON.stringify({cases,options,passStyles:['chip','screen','fake','rpo'],exact:true},null,2));
