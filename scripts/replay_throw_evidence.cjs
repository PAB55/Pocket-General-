'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const worker=path.join(__dirname,'../engine/simulation-worker.js');

function replay(data,workerPath=worker){
 assert.equal(data.format,'pocket-general-throw');
 assert.equal(data.version,1);
 if(workerPath===worker){
  const index=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
  const version=Number(index.match(/const SIMULATION_WORKER_VERSION=(\d+);/)?.[1]);
  assert.equal(data.workerVersion,version,'Use the worker from the matching release (optional second argument).');
 }
 const {input,event,timeline}=data;
 assert.equal(timeline.hz,60);
 assert.equal(timeline.frames.length,721*42);
 assert(timeline.frames.every(Number.isFinite),'Non-finite coordinate');
 assert(['bullet','touch','lob'].includes(event.type));
 assert(Number.isInteger(event.i)&&event.i>=0&&event.i<5);
 const {calculateSimulation}=require(path.resolve(workerPath));
 const packed={...timeline,frames:Float64Array.from(timeline.frames)};
 const run=(kind,event)=>calculateSimulation(input,{kind,event,timeline:packed});
 const arrival=run('pass',event);
 const result=arrival.result==='COMPLETE'?run('run',arrival):arrival.result==='INTERCEPTION'?run('return',arrival):arrival;
 const replayed={};
 for(const key of ['i','type','release','result','deadReason','gain','end','catchAt','catchGain','yac','offTarget','executionChance','catchAttempt','passContact','tipRecovery','returnYards','returnTD']){
  replayed[key]=key==='gain'?Math.round(result.gain||0):result[key]??null;
 }
 assert.deepEqual(JSON.parse(JSON.stringify(replayed)),data.outcome,'Recorded and reproduced throw differ');
 return {receiver:data.receiver,type:event.type,release:event.release,rollout:input.extended&&input.side!==0,
  result:replayed.result,reason:replayed.deadReason,gain:replayed.gain,end:replayed.end};
}
if(require.main===module){
 const [file,workerOverride]=process.argv.slice(2);
 if(!file)throw Error('Usage: node scripts/replay_throw_evidence.cjs <throw.json> [matching trusted worker.js]');
 assert(fs.statSync(file).size<=2_000_000,'Throw evidence is too large');
 console.log(JSON.stringify(replay(JSON.parse(fs.readFileSync(file,'utf8')),workerOverride)));
}
module.exports={replay};
