'use strict';
const assert=require('node:assert/strict'),api=require('../engine/engine2-timeline'),w=require('../engine/simulation-worker'),models=require('../engine/engine2-players3d'),motion=require('../engine/engine2-motion'),scene=require('../engine/engine2-scene'),gpu=require('../engine/helmet-gpu');
const results={};let events=0,heldFrames=0,airFrames=0,tackles=0;
const writer=gpu.createTriangleWriter();
function check(t,time,owner){
 const play=t.play,found=models.ballPose(t,time);
 assert.equal(found.owner,owner,play.result+' @ '+time);
 const pos=t.createPose(),ball=t.createBall();t.sampleInto(time,pos);t.sampleBallInto(time,ball);
 const saved=[...pos],before=[...ball],contact=scene.createRunPose();scene.sampleRunPose(t,time,pos,contact);
 if(owner>=0){
  const r=models.rig(t.entities[owner],pos,null,contact,owner,found);
  assert(r.ballPoint?.every(Number.isFinite));heldFrames++;
  for(let i=0;i<t.entities.length;i++)if(i!==owner)assert.equal(models.rig(t.entities[i],pos,null,contact,i,found).ballPoint,null);
 }else{assert(t.entities.every((e,i)=>models.rig(e,pos,null,contact,i,found).ballPoint===null));airFrames++;}
 if(events%3===0){
  const track=motion.buildMotionTrack(t),loc=track.createPose();track.sampleInto(time,loc);
  const cam=scene.cameraFor('detail',pos[1],t.spot),a=models.buildFaces(t,pos,loc,contact,420,420,cam,scene.project,found);
  writer.reset();assert(writer.append(a.faces,1,160)&&writer.count<36000);
  assert.deepEqual(models.buildFaces(t,pos,loc,contact,420,420,cam,scene.project,found),a);
 }
 assert.deepEqual([...pos],saved);t.sampleBallInto(time,ball);assert.deepEqual([...ball],before);
 events++;
 return found;
}
for(const dir of [-1,1])for(const concept of ['INSIDE ZONE','OUTSIDE ZONE','POWER','COUNTER']){
 const t=api.createRunTimeline(w.calculateSimulation(api.demoRunInput(concept,dir),{kind:'render-run-timeline'})),p=t.play;
 assert(p.mesh!==null);
 check(t,0,0);const before=check(t,p.mesh-.075,0);assert(before.exchange>0&&before.exchangeWith===p.owner);
 check(t,p.mesh,p.owner);check(t,Math.min(t.limit,p.mesh+.25),p.owner);
 const terminal=check(t,t.limit,p.owner);
 assert.equal(t.possessionAt(t.limit),'dead');
 if(t.events.some(e=>e.kind==='tackle'&&Math.abs(e.at-t.limit)<1e-6)){
  const pos=t.createPose(),contact=scene.createRunPose();t.sampleInto(t.limit,pos);scene.sampleRunPose(t,t.limit,pos,contact);
  const down=models.rig(t.entities[p.owner],pos,null,contact,p.owner,terminal);
  assert(down.down>.95&&down.ballPoint[1]<.75);tackles++;
 }
}
for(const dir of [-1,0,1])for(const seed of [443011,445011])for(const receiver of [0,1,4])for(const type of ['bullet','lob'])for(const releaseTick of [90,120,480]){
 const t=api.createPlayTimeline(w.calculateSimulation(api.demoInput(dir,seed),{kind:'render-pass-timeline',receiver,type,releaseTick})),p=t.play;
 if(results[p.result])continue;results[p.result]=true;
 check(t,0,0);
 if(p.release===null){check(t,t.limit,0);continue;}
 const load=check(t,p.release-.10,0),during=check(t,p.release,-1);
 assert(load.qb>0&&during.throwing>0);
 check(t,(p.release+p.arrival)/2,-1);
 check(t,p.arrival,p.owner);check(t,t.limit,p.owner);
}
assert(tackles>0&&['COMPLETE','INCOMPLETE','INTERCEPTION','SACK'].every(k=>results[k]));
console.log({events,heldFrames,airFrames,tackles,passResults:Object.keys(results),deterministic:true});
