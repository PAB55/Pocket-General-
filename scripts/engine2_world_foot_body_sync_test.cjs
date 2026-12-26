'use strict';
const assert=require('node:assert/strict'),M=require('../engine/engine2-players3d');
const e={id:'SKILL1',team:'offense',role:'SKILL',armGuard:0},positions=[0,0,0,0],motion=[0,1,7,0,5.2,15,0,.9,0,1,7,0,5.2,15,0,.9],contact={kind:new Uint8Array(2),partner:new Int8Array([-1,-1]),weight:new Float32Array(2)};
const footLocks=[null,{phase:.2,feet:[{x:-.21,z:.37,y:.065},{x:.21,z:-.37,y:.11}]}],base={owner:-1,groundGait:true,causalFacing:true},action={...base,footLocks};
function rig(ent,a,c=contact){return M.rig(ent,positions,motion,c,1,a,true,true,1.65*1.42);}
const free=rig(e,action),old=rig(e,base);assert.notDeepEqual(free.torso,old.torso);assert.equal(free.footPhase,.2);
for(const [label,ent,a,c] of [['guard',{...e,armGuard:1},action,contact],['carry',e,{...action,owner:1},contact],['catch',e,{...action,catchReceiver:1,catchReach:1},contact],['miss',e,{...action,missReceiver:1,missBlend:1},contact],['tip',{...e,team:'defense'},{...action,tipDefender:1,tipBlend:1},contact],['tackle',e,action,{kind:new Uint8Array([0,4]),partner:new Int8Array([-1,0]),weight:new Float32Array([0,.8])}]]){
 const {footLocks:_,...aOld}=a,r=rig(ent,a,c),b=rig(ent,aOld,c);
 assert.deepEqual(r.torso,b.torso,label);assert.deepEqual(r.head,b.head,label);assert.deepEqual(r.ballPoint,b.ballPoint,label);
 for(let j=0;j<2;j++)for(const key of ['shoulder','elbow','hand'])assert.deepEqual(r.limbs[j][key],b.limbs[j][key],[label,j,key]);
}
console.log('Free runner bob and arm clock follows ground contacts; reserved catch/carry/tip/miss/tackle upper poses exact');
