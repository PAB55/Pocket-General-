'use strict';
const assert=require('assert/strict'),T=require('../engine/tactical-locomotion'),M=require('../engine/engine2-players3d');
let samples=0, reverse=0,ground=0,lift=0,maxDiff=0;
for(const yaw of [0,Math.PI/2,Math.PI,-Math.PI/2])for(const velocity of [[0,0],[0,3],[0,-3],[0,8],[8,0],[3,3]])for(const plant of [0,.3,1])for(const brace of [0,.6,1])for(const line of [false,true])for(let k=0;k<=40;k++)for(const side of [-1,1]){
 const gait=k/40, [vx,vz]=velocity, pace=Math.hypot(vx,vz),m={gait,vx,vz,yaw},a=T.spriteGroundStep(m,side,plant,brace,line),b=M.groundStep(gait,side,pace,plant,1-.88*brace,line);
 const hx=Math.sin(yaw),hz=Math.cos(yaw),long=vx*hx+vz*hz,lat=vx*hz-vz*hx,forward=pace>.01?long/pace:1,right=pace>.01?lat/pace:0,range=.085*(line?1.28:1),offset=range*Math.tanh(b.z*right/range);
 const expected=[hx*b.z*forward+hz*offset,hz*b.z*forward-hx*offset,b.lift];
 maxDiff=Math.max(maxDiff,Math.abs(a.x-expected[0]),Math.abs(a.z-expected[1]),Math.abs(a.lift-expected[2]));
 assert.equal(a.phase,b.phase);assert(a.lift>=0);assert(Math.abs(a.x-expected[0])<1e-8&&Math.abs(a.z-expected[1])<1e-8&&Math.abs(a.lift-expected[2])<1e-8);
 if(a.phase<.5){assert.equal(a.lift,0);ground++;}else if(a.lift>0)lift++;
 if(long<0)reverse++;samples++;
}
assert.equal(T.spriteGroundStep({},1,0,0,false),null);
console.log({samples,reverse,ground,lift,maxDiff,exactShared3DGait:true});
