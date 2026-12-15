'use strict';
// Descriptive regression baseline, not a fitted physics model or a training authorization.
const fs=require('node:fs'),path=require('node:path');
const {validateSource,summarizeBenchmark}=require('./full_game_smoke_test.cjs');
const SEEDS=Object.freeze([0,24,48]),GAMES_PER_COHORT=12;
// Provisional engineering screening bands, not statistical confidence intervals.
const BANDS=Object.freeze({completion:.05,interception:.015,sack:.02,yardsPerCompletion:1.5,designedYPC:.75,negativeRushRate:.04,explosiveRushRate:.025,scrambleYPC:1.5});
function compare(report){
 return Object.entries(BANDS).map(([metric,tolerance])=>{
  const actual=report.simulation[metric],reference=report.historical[metric];
  if(!Number.isFinite(actual)||!Number.isFinite(reference))throw Error('Missing metric: '+metric);
  const difference=actual-reference;
  return {metric,actual,reference,difference,tolerance,withinBand:Math.abs(difference)<=tolerance};
 });
}
function audit(source,historical){
 const all=[],cohorts=SEEDS.map(seed=>{
  const games=validateSource(source,'imperfect',true,GAMES_PER_COHORT,seed);
  if(games.length!==GAMES_PER_COHORT)throw Error('Incomplete cohort');
  all.push(...games);
  const report=summarizeBenchmark(games,historical);
  return {seed,games:games.length,sample:report.sample,comparison:compare(report)};
 });
 const pooled=summarizeBenchmark(all,historical),comparison=compare(pooled);
 return {schema:1,scope:pooled.scope,policy:'imperfect',historicalGames:pooled.historicalGames,simulatedGames:all.length,sample:pooled.sample,cohorts,pooled:comparison,allCohortsWithinBands:cohorts.every(c=>c.comparison.every(m=>m.withinBand)),pooledWithinBands:comparison.every(m=>m.withinBand),trainingAuthorized:false,limitations:['Historical mirror is descriptive, not official play-level EPA or tracking.','Synthetic single-team policy is not a representative human or league-wide policy.','Engineering bands are provisional and must be frozen before independent validation.','No device telemetry, trained EP model or independent calibrated policy validation.']};
}
module.exports={audit,compare,SEEDS,GAMES_PER_COHORT,BANDS};
if(require.main===module){
 const root=path.join(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
 const report=audit(read('index.html'),JSON.parse(read('data/benchmarks/shield-2026-weeks3-13.json')));
 console.log(JSON.stringify(report,null,2));
 if(process.argv.includes('--require-bands')&&(!report.allCohortsWithinBands||!report.pooledWithinBands))process.exitCode=1;
}
