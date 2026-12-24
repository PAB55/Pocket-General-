'use strict';
const fs=require('fs'),path=require('path'),assert=require('node:assert/strict'),root=path.resolve(__dirname,'..');
const B=require(process.argv[2]),W=require(root+'/engine/simulation-worker.js'),lab=require('./diverse_physics_lab.cjs').createDiverseLab(fs.readFileSync(root+'/index.html','utf8'),W,require('./physics_self_play.cjs').createLab);
const covers=['Cover 1','Cover 2','Cover 3','Cover 4','Cover 0 blitz','Cover 2 Man'],results=[];
for(const f of process.argv.slice(3)){
 const audit=JSON.parse(fs.readFileSync(f,'utf8'));assert.equal(audit.scenarios,audit.requested);
 for(const e of audit.changed){
  const j=e.j,q=lab.scenario((audit.quickOnly?'short-pocket-quick-held-20261223:':'short-pocket-hands-held-20261223:')+(audit.offset+j),true);
  if(audit.quickOnly)q.routes=[['slant','hitch','cross','quickout','flat'],['quickout','curl','cross','slant','angle'],['hitch','snag','out','cross','check']][j%3].slice();
  if(j%12===0){q.spot=3;q.need=Math.min(q.need,97);}else if(j%12===1){q.spot=90;q.need=Math.min(q.need,10);}
  const x=lab.input(q,covers[j%6]);assert.equal(e.dir,0,'nonpocket change');
  const on=structuredClone(x);on.scenarioInfo.shortPocketHandsShadow=true;
  const job={kind:'render-pass-timeline',receiver:e.receiver,type:e.type,releaseTick:Math.round(e.release*60)};
  const a=B.calculateSimulation(x,job).play,b=W.calculateSimulation(on,job).play;
  assert.equal(a.result,e.outcome[0]);assert.equal(b.result,e.outcome[1]);assert.equal(a.release,b.release);
  results.push({offset:audit.offset,j,depth:e.depth,actual:e.actual,baseline:a,shadow:b});
 }
}
console.log(JSON.stringify({cases:results.length,results},null,2));
