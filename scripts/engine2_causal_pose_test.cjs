'use strict';
const assert=require('node:assert/strict');
const bridge=require('../engine/engine2-live-preview'),mesh=require('../engine/engine2-players3d');
const q={x:0,z:-5},pose={pace:5,heading:{x:0,z:-1},run:.7,cycle:7,plant:0,facingEvidence:{vx:0,vz:-5,px:0,pz:-5,pace:5,oldPace:5}};
const players=Array.from({length:21},(_,i)=>({p:{x:i%7,z:2+Math.floor(i/7)},d:i<11,l:i>=7&&i<16,i:i>=16?i-16:undefined,pose:{...pose}}));
players[7].pose={...pose,engaged:true,contact:players[11].p};
players[11].pose={...pose,engaged:true,contact:players[7].p};
const uniform={offense:{},defense:{}};
const track=Array.from({length:22},(_,i)=>({x:0,z:i<12?-1:1,travel:i*.05,plant:.5,pace:4,brace:i===8||i===12?.75:0}));
track[0]={...track[0],x:0,z:1};
const base=bridge.frame(q,pose,players,uniform,.8,null,true,false);
const causal=bridge.frame(q,pose,players,uniform,.8,null,true,false,track);
assert.deepEqual(causal.xy,base.xy);
assert(causal.action.causalFacing);
assert.equal(causal.motion[0],0);assert.equal(causal.motion[1],1);
assert.equal(causal.motion[6],.5);
assert(Math.abs(causal.motion[7]-4/8.5)<1e-6);
assert.equal(causal.contact.kind[8],1);assert(Math.abs(causal.contact.weight[8]-.51)<1e-6);
assert.equal(causal.contact.partner[8],-1);
const body=mesh.rig(causal.timeline.entities[8],causal.xy,causal.motion,causal.contact,8,causal.action,true,true);
assert(Math.abs(Math.abs(body.angle)-Math.PI)<1e-6);
assert(body.braced>.5);
const reduced=bridge.frame(q,pose,players,uniform,.8,null,true,true,track);
assert(!reduced.action.causalFacing);
assert.deepEqual(bridge.frame(q,pose,players,uniform,.8,null,true,false,track.slice(1)),base);
const original=JSON.stringify(track);
const held=bridge.frame(q,pose,players,uniform,.4,.5,true,false,track);
assert.equal(JSON.stringify(track),original);
assert(held.action.exchange>0);assert.equal(held.action.exchangeWith,21);
assert.equal(held.action.owner,0);
const qb=mesh.rig(held.timeline.entities[0],held.xy,held.motion,held.contact,0,held.action,true,true);
assert.equal(qb.angle,0);assert(qb.ballPoint);
const after=bridge.frame(q,pose,players,uniform,.6,.5,true,false,track);
assert.equal(after.action.owner,-1); // No invented ball ownership without recorded carry evidence.
for(const i of [8,12]){
 assert.equal(after.contact.kind[i],1);
 assert(Math.abs(after.contact.weight[i]-.51)<1e-6);
}
console.log('3D causal pose: exact world points, retained brace, travel-based feet, handoff reach and owner evidence, old/reduced fallback.');
