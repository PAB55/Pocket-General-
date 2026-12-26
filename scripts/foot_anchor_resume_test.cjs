'use strict';
const assert=require('node:assert/strict'),F=require('../engine/engine2-ground-contacts');
const role='rx',root={x:0,z:0},motion={yaw:0,x:0,z:1,pace:.60,vx:0,vz:.60,plant:0,brace:0,gait:0,travel:0};
const make=contact=>{
 const feet=[-1,1].map((side,j)=>{const n=F.neutral(root,0,side,role);return {...n,y:.065,phase:j===0?.497:.997,duty:.56,contact:j===0||contact,from:n,forced:false,correction:0};});
 const old={phase:0,yaw:0,pace:.1,root,feet,vx:0,vz:.1,accelX:0,accelZ:0,balanceX:0,balanceZ:0};
 const read=t=>[{x:0,z:t*.6}],motions=()=>[motion],track=F.create([role],read,motions,[[old]]);
 track(1/30);const now=track.copyPrefix(2)[1][0].feet[1];assert(now.phase<.1&&now.contact,'stationary-to-moving gait must wrap to stance');
 return {before:old.feet[1],after:now};
};
const planted=make(true),swing=make(false);
assert.equal(planted.after.x,planted.before.x);assert.equal(planted.after.z,planted.before.z);
assert(Math.hypot(swing.after.x-swing.before.x,swing.after.z-swing.before.z)>.05,'real swing still generates touchdown');
console.log({groundedAnchorPreserved:true,actualSwingTouchdownPreserved:true});
