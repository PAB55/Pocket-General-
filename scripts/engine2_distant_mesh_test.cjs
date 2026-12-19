'use strict';
const assert=require('node:assert/strict');
const model=require('../engine/engine2-players3d');
const cam={top:40,depth:50},w=390,h=360;
function project(x,z,w,h,c){
 const u=(c.top-z)/c.depth,den=1-.32*Math.max(-.5,Math.min(1.15,u)),v=.68*u/den;
 return {x:w/2+x*((w-4)/(160/3))*(.83+.17*v),y:h*v,scale:.70/den};
}
function player(team,z,{owner=-1,weight=0,style='pads-motion',distant=false}={}){
 const entities=[{id:'QB',team:'offense'},{id:'TARGET',team}],positions=Float32Array.of(0,-2,7,z);
 const motion=new Float32Array(16);motion[8]=.7;motion[9]=.7;motion[13]=.25;motion[15]=1;
 const contact={kind:Uint8Array.of(0,1),partner:Int8Array.of(-1,-1),weight:Float32Array.of(0,weight)};
 return model.buildFaces({entities},positions,motion,contact,w,h,cam,project,
   {owner,showBall:false},false,true,style,distant);
}
const candidates=[];
function arms(team,z,context={}){
 return [player(team,z,context),player(team,z,{...context,distant:true})];
}
for(const z of [22,25,29,37]){
 const [base,light]=arms('defense',z);
 assert.deepEqual(light.silhouettes,base.silhouettes);
 if(z<37)assert.equal(base.faces.length-light.faces.length,22);
 else assert(base.faces.length>light.faces.length);
 // QB and all nearer geometry remain exact; only the far defender can differ.
 assert.deepEqual(light.faces.filter(x=>x.depth>55),base.faces.filter(x=>x.depth>55));
 candidates.push(base.faces.length-light.faces.length);
}
for(const row of [['offense',29],['defense',12],['defense',29,{owner:1}],
                  ['defense',29,{weight:.5}],['defense',29,{style:null}]]){
 const [base,light]=arms(...row);assert.deepEqual(light,base);
}
console.log({facesSavedPerFarDefender:candidates,protectedArms:5,unchangedGroundAnchors:true});
