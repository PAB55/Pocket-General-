'use strict';
const assert=require('node:assert/strict');
const assets=require('../engine/engine2-live-preview'),model=require('../engine/engine2-players3d');
const groups=Array.from({length:21},(_,i)=>({p:{x:i-11,z:i%5},pose:{pace:3,heading:{x:1,z:0},run:.4,plant:.2,cycle:2.8},d:i<11,l:i>=7&&i<16}));
const q={x:0,z:-6},pose={throwBlend:.6},uniforms={offense:{jersey:'#ffeecc',helmet:'#ffeecb'},defense:{jersey:'#123545'}};
const before=JSON.stringify([q,pose,groups,uniforms]);
const f=assets.frame(q,pose,groups,uniforms);
assert.equal(f.timeline.entities.length,22);assert.equal(f.timeline.entities[0].id,'QB');
assert.deepEqual(Array.from(f.xy),[q.x,q.z,...groups.flatMap(g=>[g.p.x,g.p.z])]);
assert.equal(f.action.owner,-1,'Ball must be drawn by the legacy, authoritative rendering path.');
assert.equal(f.action.throwing,.6);assert.equal(f.motion[8],1);
assert.deepEqual(f.timeline.entities[1].palette[0],[18,53,69]);
assert.equal(assets.frame(q,pose,groups.slice(1),uniforms),null,'Unsupported rosters fall back to production rendering.');
assert.equal(assets.frame({x:0,z:NaN},pose,groups,uniforms),null);
const faces=model.buildFaces(f.timeline,f.xy,f.motion,f.contact,420,378,{top:40,depth:48},(x,z)=>({x:210+x*6,y:280-z*5,scale:.9}),f.action);
assert(faces.faces.length>1000);
assert.equal(JSON.stringify([q,pose,groups,uniforms]),before);
console.log({entities:22,unchangedCoordinates:true,colorsFromTeams:true,legacyBall:true,unsupportedFallback:true,faces:faces.faces.length});

// Regular-game rushing uses the recorded mesh time and resolved carrier pose.
// The mesh must never draw a second football on top of the authoritative sprite.
const rbIndex=21,defIndex=1;
groups[20].i=4;
const pre=assets.frame(q,pose,groups,uniforms,.35,.48);
assert.equal(pre.action.owner,0);
assert.equal(pre.action.exchangeWith,rbIndex);
assert.ok(pre.action.exchange>0);
assert.equal(pre.action.showBall,false);
assert.equal(assets.frame(q,pose,groups,uniforms,.55,.48).action.owner,-1,'No receiver owns an unresolved handoff');
groups[20].pose={...groups[20].pose,carry:true,tackle:.8};
groups[0].pose={...groups[0].pose,tackleActor:.9,contact:groups[20].p};
const post=assets.frame(q,pose,groups,uniforms,.52,.48);
assert.equal(post.action.owner,rbIndex);
assert.equal(post.contact.kind[rbIndex],6);
assert.equal(post.contact.kind[defIndex],4);
assert.equal(post.contact.partner[defIndex],rbIndex);
const draw=action=>model.buildFaces(post.timeline,post.xy,post.motion,post.contact,420,378,{top:40,depth:48},(x,z)=>({x:210+x*6,y:280-z*5,scale:.9}),action).faces;
assert.ok(draw({...post.action,showBall:true}).length>draw(post.action).length);
const rig=(i,action)=>model.rig(post.timeline.entities[i],post.xy,post.motion,post.contact,i,action);
assert.notDeepEqual(rig(rbIndex,post.action).limbs,rig(rbIndex,{...post.action,owner:-1,exchange:0}).limbs);
assert.deepEqual(Array.from(post.xy),Array.from(f.xy),'Visual handoff/carry poses cannot move a player');
console.log({handoff:true,carry:true,pairedTackle:true,singleBall:true});

// A tip is its own pose, never a catch, carry, or ball-render action.
for(const k of [2,8])for(const strength of [.3,.9,1,NaN]){
 const fresh=groups.map(({pose,...g})=>({...g,pose:{...pose,carry:false,tackle:0,tackleActor:0}}));
 const base=assets.frame(q,pose,fresh,uniforms);
 fresh[k].pose.tipBlend=strength;
 const got=assets.frame(q,pose,fresh,uniforms);
 assert.deepEqual(got.xy,base.xy);assert.deepEqual(got.motion,base.motion);assert.deepEqual(got.contact,base.contact);
 assert.equal(got.action.owner,-1);assert.equal(got.action.showBall,false);assert.equal(got.action.catching,0);
 const active=Number.isFinite(strength)?k+1:-1;
 assert.equal(got.action.tipActor,active);
 const rigAt=(b,i)=>model.rig(b.timeline.entities[i],b.xy,b.motion,b.contact,i,b.action);
 for(let i=0;i<22;i++){
  const r=rigAt(got,i),z=rigAt(base,i);
  if(i===active){
   assert(r.limbs[1].hand[1]>z.limbs[1].hand[1]);
   assert.deepEqual({...r,limbs:[r.limbs[0],{...r.limbs[1],hand:z.limbs[1].hand,elbow:z.limbs[1].elbow}]},z);
  }else{assert.deepEqual(r,z);}
 }
 const mesh=b=>model.buildFaces(b.timeline,b.xy,b.motion,b.contact,420,378,{top:40,depth:48},(x,z)=>({x:210+x*6,y:280-z*5,scale:.9}),b.action);
 assert.equal(mesh(got).faces.length,mesh(base).faces.length);
 assert.deepEqual(mesh(got).silhouettes,mesh(base).silhouettes);
 fresh[k].pose.carry=true;
 assert.equal(assets.frame(q,pose,fresh,uniforms).action.tipActor,-1);
}
console.log({tipActors:2,oneArmOnly:true,positionsAndBallUnchanged:true,meshBudgetUnchanged:true});
