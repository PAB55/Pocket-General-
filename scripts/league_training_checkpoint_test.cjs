'use strict';
const fs=require('node:fs'),path=require('node:path'),source=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8'),worker=require('../engine/simulation-worker.js'),api=require('./league_training_checkpoint.cjs');
function verify(){

let checks=0;const check=(v,m)=>{if(!v)throw Error(m);checks++},fails=(fn,m)=>{let failed=false;try{fn()}catch(e){failed=true}check(failed,m)};
const config={seed:170001,rounds:1,repetitions:2,seasons:2,startYear:1,budget:60},pin='test-source-v1',initial=api.create(source,pin,config),frozen=JSON.stringify(initial);
check(api.totalJobs(config)===128,'planned jobs');check(api.nextJob(initial).off==='ARI'&&api.nextJob(initial).def==='WAS','schedule starts');
const jobs=Array.from({length:128},(_,cursor)=>api.nextJob({...initial,cursor}));check(new Set(jobs.map(j=>j.seed)).size===128,'unique seed');check(jobs[64].year===2&&jobs[64].week===1,'season rollover');
check(jobs[0].off===jobs[32].off&&jobs[0].def===jobs[32].def,'repeated matchup');check(jobs[0].off===jobs[1].def&&jobs[0].def===jobs[1].off,'both directions');
const once=api.advance(source,worker,pin,initial,8),part=api.advance(source,worker,pin,initial,3),resumed=api.advance(source,worker,pin,JSON.parse(JSON.stringify(part)),5);
check(JSON.stringify(once)===JSON.stringify(resumed),'split checkpoint exact equivalence');check(JSON.stringify(initial)===frozen,'input immutable');check(once.cursor===8&&once.totals.drives===8&&once.totals.observations>0,'physical observations');
check(Object.values(once.league.clubs).flatMap(c=>c.roster).every(p=>p.xp===0&&p.stats.snaps===0),'no game XP or stats');
check(Object.values(once.league.clubs).flatMap(c=>c.roster).some(p=>p.positionMatchups||p.matchupMemory),'memory persisted');
fails(()=>api.advance(source,worker,'other-pin',once,1),'wrong source rejected');fails(()=>api.advance(source,worker,pin,{...once,cursor:1},1),'inconsistent cursor rejected');
const saved=JSON.stringify(once);fails(()=>api.advance(source,{simulateOpponentDrive:()=>({source:'statistical'})},pin,once,1),'nonphysical receipt rejected');check(JSON.stringify(once)===saved,'failure atomic');
const league=api.advance(source,worker,pin,initial,32),coverage=new Set(Array.from({length:32},(_,cursor)=>api.nextJob({...initial,cursor}).off));
check(coverage.size===32&&league.cursor===32,'full league physical batch');
check(Object.values(league.league.clubs).every(c=>c.roster.some(p=>p.matchupMemory||p.positionMatchups)),'all clubs acquired memory');
return {checks,splitBatch:once.totals,fullLeague:league.totals,clubs:coverage.size,scope:'Actual physical worker, synthetic rosters; checkpoint replay equality and cognitive-only state; no live gameplay activation'};

}
module.exports={verify};if(require.main===module)console.log(JSON.stringify(verify(),null,2));
