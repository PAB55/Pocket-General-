'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const bridge=require('../engine/engine2-live-preview'),model=require('../engine/engine2-players3d');
const html=fs.readFileSync(require.resolve('../index.html'),'utf8');
const eventPose=new Function('cl',html.slice(html.indexOf('function eventPose('),html.indexOf('// Animate only a nearby opponent at the resolved tackle'))+'return eventPose;')((x,a,b)=>Math.max(a,Math.min(b,x)));
const q={x:0,z:-6},qp={},uniforms={offense:{},defense:{}};
const g=()=>Array.from({length:21},(_,n)=>({p:{x:n-10,z:n%5},d:n<11,l:n>=7&&n<16,i:n>=16?n-16:undefined,pose:{heading:{x:0,z:1},pace:3,run:.2,cycle:1.3}}));
const actors=g(),rx=18,cv=3,ru=8;
const setter=(e,at,reduced=false)=>actors.forEach((x,j)=>{const key=j<7?'cv':j<11?'ru':j<16?'ol':'rx';const i=j-(j<7?0:j<11?7:j<16?11:16);Object.assign(x.pose,{tipBlend:0},eventPose(e,at,key,i,7,reduced));});
const setup=(e,at,reduced=false)=>{setter(e,at,reduced);const saved=JSON.stringify(actors),f=bridge.frame(q,qp,actors,uniforms);assert.equal(JSON.stringify(actors),saved);return f};
const rigs=f=>f.timeline.entities.map((e,i)=>model.rig(e,f.xy,f.motion,f.contact,i,f.action,true,true));
const missed={result:'INCOMPLETE',i:rx-16,release:1,catchAttempt:{elapsed:.6},deadReason:'DROPPED PASS'};
let initial=setup(missed,1.2),f=setup(missed,1.6),base=rigs(initial),after=rigs(f),idx=rx+1;
assert.equal(f.action.missReceiver,idx);assert.equal(f.action.owner,-1);assert.equal(f.action.tipDefender,-1);
assert.equal(f.action.missBlend,.85);assert.deepEqual(f.xy,initial.xy);
assert.deepEqual(after.filter((_,i)=>i!==idx),base.filter((_,i)=>i!==idx));
assert(after[idx].limbs.every((v,i)=>v.hand[1]>base[idx].limbs[i].hand[1]));
assert(after.every(r=>r.ballPoint===null));
assert.deepEqual(rigs(setup(missed,2)),base);assert.deepEqual(rigs(setup(missed,1.6,true)),base);
assert.deepEqual(rigs(setup(missed,1.6)),after);
assert.deepEqual(rigs(setup({...missed,catchAttempt:null},1.6)),base);
for(const [actor,rusher] of [[cv,false],[ru,true]]){
 const tipped={...missed,passContact:{kind:'tip',defender:actor,rusher,at:.6}};
 const f=setup(tipped,1.6),r=rigs(f),idx=actor+1;
 assert.equal(f.action.tipDefender,idx);assert.equal(f.action.missReceiver,-1);assert.equal(f.action.owner,-1);
 assert(r[idx].limbs[1].hand[1]>base[idx].limbs[1].hand[1]+.5);
 assert.deepEqual(r[idx].limbs[0],base[idx].limbs[0]);
 assert.deepEqual(r.filter((_,i)=>i!==idx),base.filter((_,i)=>i!==idx));
 assert(r.every(x=>x.ballPoint===null));
 assert.deepEqual(rigs(setup(tipped,1.6,true)),base);
}
const none=setup({...missed,passContact:{kind:'pick',defender:2,at:.6}},1.6);
assert.equal(none.action.missReceiver,-1);assert.equal(none.action.tipDefender,-1);
setter(missed,1.6);actors[17].pose.missBlend=.8;assert.equal(bridge.frame(q,qp,actors,uniforms).action.missReceiver,-1);
setter(missed,1.6);actors[rx].pose.carry=true;assert.equal(bridge.frame(q,qp,actors,uniforms).action.missReceiver,-1);
console.log('Actual event-pose gates: receiver and credited defender only; exact positions, owner, no extra ball; reduced motion and scrub determinism.');

// Pre-possession successful catch: the recorded catch envelope is already
// available, but must not manufacture possession or move the football.
// Test both offense and defender, including a smooth identical arrival pose.
for(const [result,actor] of [['COMPLETE',rx],['INTERCEPTION',cv]]){
 const e={result,i:rx-16,pickDef:cv,release:1,catchAt:1.6,end:2,runFrames:[{}],deadReason:'FORWARD PROGRESS'};
 setter(e,1.2);const a=bridge.frame(q,qp,actors,uniforms),old=rigs(a);
 setter(e,1.5);const ready=bridge.frame(q,qp,actors,uniforms),idx=actor+1,pose=rigs(ready);
 assert.equal(ready.action.catchReceiver,idx);assert(ready.action.catchReach>0);assert.equal(ready.action.owner,-1);
 assert.deepEqual(ready.xy,a.xy);assert.deepEqual(pose.filter((_,i)=>i!==idx),old.filter((_,i)=>i!==idx));
 assert(pose[idx].limbs.every((v,i)=>v.hand[2]>old[idx].limbs[i].hand[2]));
 assert(pose.every(r=>r.ballPoint===null));
 const reduce=bridge.frame(q,qp,actors,uniforms,null,null,false,true);
 assert.equal(reduce.action.catchReceiver,-1);assert.deepEqual(rigs(reduce),old);
 assert.deepEqual(rigs(bridge.frame(q,qp,actors,uniforms)),pose);
 setter(e,1.6);const secured=bridge.frame(q,qp,actors,uniforms);
 assert.equal(secured.action.owner,idx);assert.equal(secured.action.catchReceiver,-1);
 assert(secured.action.catching>0);
 // At a full pre-arrival pose the hand locations match the possession frame.
 const prior=rigs({...secured,action:{...secured.action,owner:-1,catchReceiver:idx,catchReach:1}})[idx];
 const next=rigs(secured)[idx];
 assert.deepEqual(prior.limbs,next.limbs);assert.equal(prior.ballPoint,null);assert(next.ballPoint);
}
console.log('Successful reception and interception reach before possession; arrival continuity, replay determinism, no early ball, reduced motion.');
