'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),bridge=require('../engine/engine2-live-preview'),model=require('../engine/engine2-players3d');
const source=fs.readFileSync(require.resolve('../index.html'),'utf8'),take=(start,end)=>source.slice(source.indexOf(start),source.indexOf(end,source.indexOf(start)));
const marker=take('function filmQBHasBall(', 'function player(p,def,i=-1'),snap=take('function snapPresentation(', 'function sampleSnapExchange(');
const held=new Function('state',`
 let {phase,t,helmet=false,read=false,snapExchange=null,snapVisualExchange=null,teachStage=-1,filmAlt=null,record=null}=state;
 const readFieldView=()=>read; ${snap} ${marker} return qbHeldMarkerActive();
`);
const event={i:1,result:'COMPLETE',release:1.15,catchAt:1.7,end:2.9,snapExchange:{at:.3},runFrames:[{}]};
let gates=0;
for(const phase of ['pre','snapping','motion','live','choose','flight','yac','scramble','post','film','done'])for(const t of [0,.15,.299,.3,.7,1.149,1.15,1.7,2.9])for(const helmet of [false,true])for(const read of [false,true])for(const alt of [false,true])for(const teach of [-1,0]){
 const a={phase,t,helmet,read,snapExchange:{at:.3},snapVisualExchange:{at:.3},record:event,teachStage:teach,filmAlt:alt};
 const known=!helmet&&!read&&((phase==='live'||phase==='choose')&&t>=.3||phase==='film'&&teach<0&&!alt&&t>=.3&&t<1.15);
 assert.equal(held(a),known);gates++;
}
assert.equal(held({phase:'live',t:.1,snapVisualExchange:{at:.3}}),false);
assert.equal(held({phase:'live',t:.3,snapVisualExchange:{at:.3}}),true);
const q={x:0,z:-5},players=Array.from({length:21},(_,i)=>({p:{x:i-10,z:i%5},d:i<11,l:i>=7&&i<16,i:i>=16?i-16:undefined,pose:{}})),uniforms={offense:{},defense:{}};
function frame(p={},t=.75,handoff=null,reduced=false){
 return bridge.frame(q,p,players,uniforms,t,handoff,true,reduced);
}
function rig(f,i=0){return model.rig(f.timeline.entities[i],f.xy,f.motion,f.contact,i,f.action,true,true);}
let a=frame(),b=frame({qbHeld:true});
assert.equal(a.action.owner,-1);assert.equal(b.action.owner,0);
assert.equal(b.action.showBall,false);assert.deepEqual(b.xy,a.xy);assert.deepEqual(b.motion,a.motion);
assert.equal(rig(a).ballPoint,null);assert(rig(b).ballPoint.every(Number.isFinite));assert.notDeepEqual(rig(a).limbs,rig(b).limbs);
for(let i=1;i<22;i++)assert.deepEqual(rig(a,i),rig(b,i));
const fake=frame({fakeMeshReach:.8,qbHeld:true});assert.equal(fake.action.owner,0);assert.equal(fake.action.exchange,.8);assert.equal(fake.action.exchangeWith,21);assert.equal(fake.action.showBall,false);
const mesh=frame({qbHeld:true},.7,.8);assert.equal(mesh.action.owner,0);assert(mesh.action.exchange>0);
players[20].pose.carry=true;const run=frame({qbHeld:true},.8,.8);assert.equal(run.action.owner,21);assert.equal(rig(run).ballPoint,null);assert(rig(run,21).ballPoint);
players[20].pose.carry=false;const pass=frame({throwBlend:.7},1.15);assert.equal(pass.action.owner,-1);assert.equal(rig(pass).ballPoint,null);
assert.equal(frame({qbHeld:true},.8,.8).action.owner,-1);
assert.equal(frame({qbHeld:true},.7,null,true).action.owner,0);
console.log({gates,exclusivePossession:true,unchangedCoordinates:true,physicalFakePreserved:true,liveAndFilm:true});
