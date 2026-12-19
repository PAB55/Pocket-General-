'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {situation}=require('./per_rusher_contact_test.cjs'),worker=require('../engine/simulation-worker'),timeline=require('../engine/engine2-timeline'),scene=require('../engine/engine2-scene');
const known=situation(8,913117).b,raw=worker.calculateSimulation(known);
assert.equal(raw.contactRusher,1);
const p=worker.packSimulation(raw);
assert.equal(p.contactRusher,1);
const at=raw.contactTime,job={kind:'render-pass-timeline',receiver:1,type:'bullet',releaseTick:Math.round(at*60)},v=worker.calculateSimulation(known,job);
assert.equal(v.play.result,'SACK');assert.equal(v.play.sackRusher,12);
const replay=timeline.createPlayTimeline(v),positions=replay.createPose(),out=scene.createRunPose();
replay.sampleInto(at,positions);
const gap=i=>Math.hypot(positions[i*2]-positions[0],positions[i*2+1]-positions[1]);
assert(gap(13)<gap(12),'Fixture requires the actual tackler not to be the nearest defender.');
scene.sampleRunPose(replay,at,positions,out);
assert.equal(out.partner[0],12);assert.equal(out.partner[12],0);
assert.equal(out.kind[12],scene.CONTACT.tackle);assert.equal(out.kind[13],scene.CONTACT.free);
scene.sampleRunPose(replay,0,positions,out);
assert.equal(out.kind[0],scene.CONTACT.free);
assert.throws(()=>timeline.createPlayTimeline({...v,play:{...v.play,sackRusher:1}}),/Invalid sack contact/);
const legacy=worker.calculateSimulation({...known,difficulty:1},job);
assert.equal(legacy.play?.sackRusher,undefined);
const s=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const excerpt=n=>s.match(new RegExp('^function '+n+'\\([^]*?^\\}','m'))[0];
const use=new Function(`const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),cl=(x,a,b)=>Math.max(a,Math.min(x,b)); ${excerpt('eventPose')} ${excerpt('visualTackleContact')} ${excerpt('actualPassExplanation')} return {eventPose,visualTackleContact,actualPassExplanation}`)();
const snapshot=raw.sim[Math.round(at*60)],q={x:positions[0],z:positions[1]},e={i:-1,result:'SACK',end:at,sackContact:{rusher:1,at,lane:'middle'}};
assert.equal(use.visualTackleContact(e,at,snapshot,q).i,1);
assert.equal(use.actualPassExplanation(e).at,at);
assert.match(use.actualPassExplanation(e).message,/Rusher 2 finished the sack/);
assert.equal(use.actualPassExplanation({...e,sackContact:null}),null);
console.log({sackAt:at,tackler:raw.contactRusher,closerNonTackler:2,replayHighlightsActual:true,legacyNoClaim:true});

// Exercise the regular-game 3D bridge with real worker sack snapshots. The
// attacker remains the recorded rusher even when another is closer.
const preview=require('../engine/engine2-live-preview'),mesh=require('../engine/engine2-players3d');
const weights=[],head=[];
for(const offset of [-16,-14,-12,-10,-8,-6,-4,-2,0]){
 const t=at+offset/60,frame=raw.sim[Math.round(t*60)];
 replay.sampleInto(t,positions);
 const qb={x:positions[0],z:positions[1]},tackler=use.visualTackleContact(e,t,frame,qb);
 const players=[...frame.cv.map(p=>({p,d:true})),...frame.ru.map((p,i)=>({p,d:true,l:true,pose:tackler?.i===i?{tackleActor:tackler.blend,contact:tackler.carrier}:null})),...frame.ol.map(p=>({p,l:true})),...frame.rx.map((p,i)=>({p,i}))];
 const original=JSON.stringify(frame);
 const data=preview.frame(qb,use.eventPose(e,t,'qb',-1,frame.cv.length),players,{offense:{},defense:{}},t);
 const actor=1+frame.cv.length+raw.contactRusher;
 assert.deepEqual([...data.xy],[qb,...players.map(x=>x.p)].flatMap(p=>[Math.fround(p.x),Math.fround(p.z)]));
 assert.equal(data.action.showBall,false);
 assert.equal(JSON.stringify(frame),original);
 if(tackler?.blend){assert.equal(data.contact.kind[actor],4);assert.equal(data.contact.partner[actor],0);assert.notEqual(data.contact.kind[actor+1],4);}
 if(offset===-16)assert.equal(data.contact.kind[0],0);
 else assert.equal(data.contact.kind[0],6);
 weights.push(data.contact.weight[0]);
 const body=mesh.rig(data.timeline.entities[0],data.xy,data.motion,data.contact,0,data.action);
 head.push(body.head[1]);
}
assert.equal(weights[0],0);
assert.equal(weights.at(-1),1);
for(let i=1;i<weights.length;i++){
 assert(weights[i]>weights[i-1]&&weights[i]-weights[i-1]<.15);
 assert(head[i]<head[i-1]&&head[i-1]-head[i]<.16);
}
console.log({sackPoseFrames:weights.length,headBefore:head[0],headAtContact:head.at(-1),samePlayerAnchors:true});
