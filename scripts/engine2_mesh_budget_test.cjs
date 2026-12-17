'use strict';
const assert=require('node:assert/strict'),crypto=require('node:crypto'),{performance}=require('node:perf_hooks');
const timeline=require('../engine/engine2-timeline'),worker=require('../engine/simulation-worker'),motion=require('../engine/engine2-motion'),scene=require('../engine/engine2-scene'),model=require('../engine/engine2-players3d');
const baseline=process.env.PG_MESH_BASELINE&&require(process.env.PG_MESH_BASELINE);
const jobs=[...[-1,0,1].map(i=>[timeline.demoInput(i),{kind:'render-pass-timeline',receiver:1,type:'bullet',releaseTick:105}]),...['INSIDE ZONE','OUTSIDE ZONE','POWER','COUNTER'].flatMap(name=>[-1,1].map(d=>[timeline.demoRunInput(name,d,443011),{kind:'render-run-timeline'}]))];
const samples=[],hash=crypto.createHash('sha256');let frames=0;
for(const [input,job] of jobs){
 const sim=worker.calculateSimulation(input,job),clip=sim.version===3?timeline.createRunTimeline(sim):timeline.createPlayTimeline(sim),track=motion.buildMotionTrack(clip);
 for(const f of [0,.18,.38,.58,.78,1]){
  const at=clip.limit*f,pose=clip.createPose(),loc=track.createPose(),c=scene.createRunPose();
  clip.sampleInto(at,pose);track.sampleInto(at,loc);scene.sampleRunPose(clip,at,pose,c);
  for(const mode of ['wide','detail']){
   const cam=scene.cameraFor(mode,pose[1],clip.spot),args=[clip,pose,loc,c,384,400,cam,scene.project,{showBall:false}];
   samples.push([...args,false,true,'pads-motion']);
   for(const [front,packed,style] of [[false,true,'pads-motion'],[false,true,'pads'],[true,false,null]]){
    const result=model.buildFaces(...args,front,packed,style);
    if(baseline)assert.deepEqual(result,baseline.buildFaces(...args,front,packed,style));
    hash.update(JSON.stringify(result));frames++;
   }
  }
 }
}
const digest=hash.digest('hex');
assert.equal(digest,process.env.PG_EXPECTED_MESH_HASH||'fc0df913f433a78429131a695c83075f764cf61e8fbe7a40a5a6b31812874b09');
console.log({exactGeometryFrames:frames,digest});
if(baseline){
 for(const m of [baseline,model])for(const args of samples)m.buildFaces(...args);
 const results={baseline:[],candidate:[]};
 for(let run=0;run<8;run++){
  const pair=[['baseline',baseline],['candidate',model]];if(run%2)pair.reverse();
  for(const [key,m] of pair)for(const args of samples){
   const at=performance.now();m.buildFaces(...args);results[key].push(performance.now()-at);
  }
 }
 for(const [key,a] of Object.entries(results)){a.sort((x,y)=>x-y);console.log(key,{n:a.length,p50:a[Math.floor(a.length*.5)],p95:a[Math.floor(a.length*.95)]});}
}
