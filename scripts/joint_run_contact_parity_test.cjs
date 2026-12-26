'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),W=require('../engine/simulation-worker');
const root=path.resolve(__dirname,'..'),source=fs.readFileSync(path.join(root,'index.html'),'utf8'),worker=fs.readFileSync(path.join(root,'engine/simulation-worker.js'),'utf8'),{liveReference}=require('./live_run_reference.cjs')(source,worker);
const {demoRunInput,demoInput}=require('../engine/engine2-timeline');
const inputFile=process.argv[2];
let cases=inputFile?JSON.parse(fs.readFileSync(inputFile,'utf8')).filter((v,i)=>i%6===0).map(v=>v.input):['INSIDE ZONE','OUTSIDE ZONE','POWER','COUNTER'].flatMap(name=>[-1,1].flatMap(dir=>[1,7,12,83,443011,7192].map(seed=>demoRunInput(name,dir,seed))));
let trajectories=0,passes=0,hand=0,meshes=0,contactPairs=0;
for(const old of cases){
 const input={...old,scenarioInfo:{...old.scenarioInfo,jointRunSweepShadow:true}}, actual=W.calculateSimulation(input,null),ref=liveReference(input);
 assert.deepEqual(ref.sim,actual.sim);assert.equal(ref.limit,actual.limit);trajectories++;
 const lab=W.calculateSimulation(input,{kind:'render-run-timeline'}),at=lab.play.mesh;if(at!==null){meshes++;
  const event={i:-1,result:'HANDOFF',gain:0,score:0,end:at,captureRunContacts:true};
  const expected=ref.runAfterCatch({...event}),got=W.calculateSimulation(input,{kind:'run',timeline:W.packSimulation(actual),event:{...event}});
  assert.deepEqual(expected,got);assert(got.runContactFrames.length===got.runFrames.length);contactPairs+=got.runContactFrames.flat().length;hand++;
 }
}
// Unit shape controls: same-team contact must not affect ordinary passing.
for(const dir of [-1,0,1]){const x=demoInput(dir),input={...x,scenarioInfo:{...x.scenarioInfo,jointRunSweepShadow:true}};assert.deepEqual(W.calculateSimulation(x,null),W.calculateSimulation(input,null));passes++;}
console.log({trajectories,framesPerTrajectory:721,hand,meshes,contactPairs,passes});
