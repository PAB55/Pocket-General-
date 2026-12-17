'use strict';
const assert=require('node:assert/strict');
const timeline=require('../engine/engine2-timeline'),worker=require('../engine/simulation-worker'),motion=require('../engine/engine2-motion'),scene=require('../engine/engine2-scene'),models=require('../engine/engine2-players3d'),gpu=require('../engine/helmet-gpu');
const jobs=[{input:timeline.demoInput(1),job:{kind:'render-pass-timeline',receiver:1,type:'bullet',releaseTick:120}},...['OUTSIDE ZONE','POWER','COUNTER'].flatMap(name=>[-1,1].map(direction=>({input:timeline.demoRunInput(name,direction,443011),job:{kind:'render-run-timeline'}})))];
const writer=gpu.createTriangleWriter();
let frames=0,contactFrames=0,maxTriangles=0,changed=0,opaque=0,front=0;
for(const {input,job} of jobs){
 const raw=worker.calculateSimulation(input,job),clip=raw.version===3?timeline.createRunTimeline(raw):timeline.createPlayTimeline(raw);
 const track=motion.buildMotionTrack(clip),pose=clip.createPose(),loc=track.createPose(),contact=scene.createRunPose();
 for(const time of [0,clip.limit*.30,clip.limit*.55,clip.limit*.82,clip.limit]){
  clip.sampleInto(time,pose);track.sampleInto(time,loc);scene.sampleRunPose(clip,time,pose,contact);
  const before=Array.from(pose);
  const cam=scene.cameraFor('detail',pose[1],clip.spot),args=[clip,pose,loc,contact,420,420,cam,scene.project],data=models.buildFaces(...args);
  assert(data.faces.length>0&&data.silhouettes.length<=22);
  const lite=models.buildFaces(...args,null,true);
  assert.deepEqual(lite.silhouettes,data.silhouettes);
  assert(lite.faces.length>0&&lite.faces.length<data.faces.length);
  assert(lite.faces.every(f=>f.points.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y))));
  opaque+=data.faces.length;front+=lite.faces.length;
  assert.deepEqual(data,models.buildFaces(...args),'Scrubbing to the same time must produce the same model');
  assert.deepEqual(Array.from(pose),before,'Rendering must not modify the physics timeline');
  writer.reset();assert(writer.append(data.faces,1,160));const triangles=writer.count/3;
  assert(Number.isInteger(triangles)&&triangles<12000);
  assert(data.faces.every((f,i)=>i===0||data.faces[i-1].depth>=f.depth));
  maxTriangles=Math.max(maxTriangles,triangles);
  if(contact.weight.some(w=>w>0)){
   contactFrames++;
   const quiet=models.buildFaces(clip,pose,loc,null,420,420,cam,scene.project);
   assert.deepEqual(quiet.silhouettes,data.silhouettes);
   if(JSON.stringify(quiet.faces)!==JSON.stringify(data.faces))changed++;
  }
  frames++;
 }
}
assert(contactFrames>0&&changed===contactFrames);
const test={id:'OL1',team:'offense',role:'OL'},positions=new Float32Array([0,0,1,0]),locomotion=new Float32Array([1,0,7,0,0,.8,.6,.9]);
const a=models.rig(test,positions,locomotion,null,0);
assert.equal(a.angle,Math.PI/2,'A lateral runner must face sideways');
assert.notDeepEqual(a.limbs[0].foot,a.limbs[1].foot);
const braced=models.rig(test,positions,locomotion,{partner:[1],kind:[1],weight:[1]},0);
const down=models.rig(test,positions,locomotion,{partner:[1],kind:[6],weight:[1]},0);
assert(braced.limbs[0].hand[2]>a.limbs[0].hand[2]);
assert(down.head[1]<braced.head[1]);
assert(front/opaque<.60);
console.log({clips:jobs.length,frames,contactFrames,maxTriangles,opaque,front,deterministicSeek:true,physicsCoordinatesUnchanged:true});
