'use strict';
const assert=require('node:assert/strict');
const mesh=require('../engine/engine2-players3d'),gpu=require('../engine/helmet-gpu');
const positions=new Float32Array([0,0]),motion=new Float32Array([0,1,0,0,0,0,0,0]);
const entity={id:'QB',team:'offense',role:'QB'},timeline={entities:[entity]},contact={kind:[0],weight:[0],partner:[-1]};
const camera={top:30,depth:55};
function project(x,z){return {x:210+x*7,y:210-z*6,scale:.8};}
const args=[timeline,positions,motion,contact,420,420,camera,project,{showBall:false},false,true];
const classic=mesh.buildFaces(...args),padded=mesh.buildFaces(...args,'pads');
const boundary=faces=>{
 const vertices=faces.flatMap(f=>f.points),xs=vertices.map(v=>v.x),ys=vertices.map(v=>v.y);
 return {width:Math.max(...xs)-Math.min(...xs),height:Math.max(...ys)-Math.min(...ys)};
};
const x=boundary(classic.faces),y=boundary(padded.faces);
assert(y.width>=x.width*1.18 && y.height<=x.height);
assert.equal(classic.faces.length,padded.faces.length);
assert.deepEqual(classic.silhouettes,padded.silhouettes);
assert.deepEqual(Array.from(positions),[0,0]);
for(const a of [classic,padded]){
 const writer=gpu.createTriangleWriter();assert(writer.append(a.faces,1,160));
 assert(writer.count>0&&writer.count<1200);
}
assert.deepEqual(padded,mesh.buildFaces(...args,'pads'));
const l={id:'OL1',team:'offense',role:'OL'},before=mesh.rig(l,positions,motion,contact,0),after=mesh.rig(l,positions,motion,contact,0,null,true);
assert(after.torso[1]<before.torso[1]&&after.width>before.width);
assert.deepEqual(after.limbs.map(f=>f.foot[1]),before.limbs.map(f=>f.foot[1]));
console.log(JSON.stringify({classic:x,padded:y,faces:padded.faces.length,groundAnchor:true,footHeightParity:true,unchangedTopology:true}));

const enlarged=mesh.buildFaces(...args,'pads-motion',{horizontal:1.42,vertical:1.18});
const original=mesh.buildFaces(...args,'pads-motion');
const oldBounds=boundary(original.faces),newBounds=boundary(enlarged.faces);
assert(newBounds.width>=oldBounds.width*1.35 && newBounds.height>=oldBounds.height*1.10);
assert.deepEqual(enlarged.silhouettes,original.silhouettes);
assert.equal(enlarged.faces.length,original.faces.length);
assert.deepEqual(Array.from(positions),[0,0]);
console.log(JSON.stringify({oldBounds,newBounds,groundAnchor:true,unchangedTopology:true}));
