'use strict';
const assert=require('node:assert/strict');
// A zone safety can preserve top leverage on an observed, sustained stem
// inside his assignment. No extra speed, changed reaction clock or route knowledge.
function carryLeverage(target,safety,now,prev,older,bounds,room){
 if(!now||!prev||!older||!bounds||room<25||now.z<8||now.z>room-1)return target;
 const left=bounds.left<=-25.5?-25.5:bounds.left+2.2,right=bounds.right>=25.5?25.5:bounds.right-2.2;
 if(now.x<=left||now.x>=right||prev.x<left||prev.x>right||safety.z<now.z-.75)return target;
 const dt=.12,v=(now.z-prev.z)/dt,old=(prev.z-older.z)/dt,
 x=(now.x-prev.x)/dt,x0=(prev.x-older.x)/dt;
 if(Math.min(v,old)<5.1||Math.abs(x)>v*.75||Math.abs(x0)>old*.75)return target;
 const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
 const stable=clamp(1-Math.abs(v-old)/6,0,1),settle=clamp((now.z-8)/4,0,1);
 const horizon=clamp(Math.min(v,old),5.1,10.8)*.22;
 const projected=now.z+horizon+3.35;
 const add=clamp(projected-target.z,0,3.4)*stable*settle;
 const z=Math.min(room+6,target.z+add);
 return z>target.z?{x:target.x,z}:target;
}
function patch(src){
 const once=(a,b)=>{assert.equal(src.split(a).length,2,a);src=src.replace(a,b);};
 const key='function competitiveZoneTarget(';
 once(key,carryLeverage.toString()+'\n'+key);
 const marker='if(extended&&side!==0&&time>ex+.40';
 once(marker,`if(deep&&zoneEligible[i]&&difficulty>1.05&&!scenarioInfo?.tracking&&!scenarioInfo?.practiceCoverTwo&&!scenarioInfo?.practiceCoverThree&&!calledRun&&passStyle==='standard'&&!extended&&!input.defensiveCoordination&&
    (s[5]==='Cover 2'||s[5]==='Cover 3'||s[5]==='Cover 4')&&time>=.45){
  const k=zone[i];
  if(k>=0&&!isBlocker(k)){
   const prev2=sim[Math.max(0,j-Math.round((recognition+.24)/DT))].rx[k];
   target=carryLeverage(target,p,recognized[k],priorRecognized[k],prev2,zoneResponsibility(bases,flags,i,zoneEligible),goal());
  }
 }${marker}`);
 return src;
}
module.exports={carryLeverage,patch};
