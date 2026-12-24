'use strict';
const timeline=require('../engine/engine2-timeline'),worker=require('../engine/simulation-worker'),motion=require('../engine/engine2-motion'),scene=require('../engine/engine2-scene'),model=require('../engine/engine2-players3d');
const frames=[];
for(const [input,job] of [[timeline.demoInput(1),{kind:'render-pass-timeline',receiver:1,type:'bullet',releaseTick:105}],[timeline.demoRunInput('COUNTER',-1,443011),{kind:'render-run-timeline'}]]){
 const sim=worker.calculateSimulation(input,job),clip=sim.version===3?timeline.createRunTimeline(sim):timeline.createPlayTimeline(sim),track=motion.buildMotionTrack(clip);
 for(const frac of [.1,.42,.78]){
  const at=clip.limit*frac,pose=clip.createPose(),loc=track.createPose(),c=scene.createRunPose();
  clip.sampleInto(at,pose);track.sampleInto(at,loc);scene.sampleRunPose(clip,at,pose,c);
  const cam=scene.cameraFor('detail',pose[1],clip.spot);
  frames.push(model.buildFaces(clip,pose,loc,c,390,351,cam,scene.project,{showBall:false},false,true,'pads-motion').faces);
 }
}
console.log(JSON.stringify(frames));
