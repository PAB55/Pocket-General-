'use strict';
// Descriptive per-concept regression; no claim of empirical NFL sneak calibration.
const {validateSource,summarizeBenchmark}=require('./full_game_smoke_test.cjs');
const {compare}=require('./realism_baseline_audit.cjs');
function audit(source,historical,seed=144,count=12){
 const games=validateSource(source,'imperfect',true,count,seed),runs=games.flatMap(g=>g.runDetails);
 const groups={};
 for(const r of runs){
  if(!Number.isFinite(r.gain)||!Number.isFinite(r.duration)||r.duration<0||!Number.isFinite(r.maxAbsX))throw Error('Invalid run observation');
  const g=groups[r.concept]??={n:0,yards:0,negative:0,explosive:0,maxAbsX:0,gains:{}};
  g.n++;g.yards+=r.gain;g.negative+=Number(r.gain<0);g.explosive+=Number(r.gain>=20);g.maxAbsX=Math.max(g.maxAbsX,r.maxAbsX);g.gains[r.gain]=(g.gains[r.gain]||0)+1;
 }
 const sneak=groups['QB SNEAK'];if(!sneak||sneak.n<3)throw Error('Insufficient sneak coverage');
 if(sneak.maxAbsX>1.5)throw Error('Sneak departed interior lane');
 if(runs.some(r=>r.concept==='QB SNEAK'&&r.start!==-.9))throw Error('Sneak did not start under center');
 const benchmark=summarizeBenchmark(games,historical),metrics=compare(benchmark);
 return {seed,games:count,sample:benchmark.sample,groups,metrics,allWithinBands:metrics.every(m=>m.withinBand),trainingAuthorized:false};
}
module.exports={audit};
if(require.main===module){const fs=require('node:fs'),path=require('node:path'),root=path.join(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');console.log(JSON.stringify(audit(read('index.html'),JSON.parse(read('data/benchmarks/shield-2026-weeks3-13.json'))),null,2));}
