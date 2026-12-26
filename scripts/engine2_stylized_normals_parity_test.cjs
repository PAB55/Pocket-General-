'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),S=require('../engine/engine2-skinned-quarterback'),M=require('../engine/engine2-players3d'),old=require(path.resolve(process.argv[2],'engine/engine2-skinned-quarterback'));
for(const [role,lod] of [['qb','detail'],['skill','low'],['line','low']]){
 const a=old.createAsset(M,role,lod),b=S.createAsset(M,role,lod);assert.deepEqual(a.indices,b.indices);assert.equal(a.vertices.length,b.vertices.length);assert.deepEqual(a.bindBones,b.bindBones);assert.deepEqual(a.armCalibration,b.armCalibration);
 let edited=0,up=0,oldUp=0;for(let i=0;i<a.vertices.length;i+=S.stride){for(const j of [0,1,2,6,7,8,9,10])assert.equal(a.vertices[i+j],b.vertices[i+j]);const x=Array.from(a.vertices.slice(i+3,i+6)),y=Array.from(b.vertices.slice(i+3,i+6));if(y.some((v,j)=>v!==x[j])){edited++;assert(Math.abs(Math.hypot(...y)-1)<1e-6);up+=+(y[1]>.4);oldUp+=+(x[1]>.4);}}
 assert(edited>0&&up>oldUp);console.log({role,vertices:a.vertices.length/S.stride,triangles:a.indices.length/3,editedNormals:edited,upwardNormals:up,oldUpwardNormals:oldUp,geometryAndWeightsExact:true});
}
