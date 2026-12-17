'use strict';
const assert=require('node:assert/strict');
// A safety can shade toward an observed seam without taking a new assignment.
// Return a confidence-weighted target offset; the standard movement integrator
// still limits acceleration, heading changes and actual lateral travel.
function reversibleSeamShade(now,prev,older,corner,safety,side,room){
 if(!corner||!safety||Math.abs(side)!==1||room<30)return null;
 const clip=(v,lo,hi)=>Math.max(lo,Math.min(hi,v)),stems=[];
 for(let i=0;i<now.length;i++){
  const a=now[i],b=prev[i],c=older[i];if(!a||!b||!c||a.z<-12)continue;
  const x=a.x*side,v=(a.z-b.z)/.12,z0=(b.z-c.z)/.12,dx=(a.x-b.x)*side/.12;
  if(x>=9&&a.z>=-3&&a.z<=8&&v<4.4&&dx>=-1)return null;
  if(x>=3.4&&a.z>=5.5&&a.z<=room-2&&Math.min(v,z0)>=5&&Math.abs(dx)<=Math.min(v,z0)*.77)
   stems.push({i,x,z:a.z,speed:Math.min(v,z0),steady:clip(1-Math.abs(v-z0)/6,0,1)});
 }
 stems.sort((a,b)=>b.x-a.x);
 const out=stems[0];if(!out||out.x<14||out.z<7.2)return null;
 const slot=stems.find(p=>p.x<=out.x-5&&p.x<=14.5&&Math.abs(p.z-out.z)<=5);
 if(!slot)return null;
 const cx=corner.x*side,sx=safety.x*side;
 if(out.z-corner.z>2.25||Math.abs(cx-out.x)>4.6||Math.hypot(cx-out.x,corner.z-out.z)>5.4)return null;
 if(safety.z<slot.z-.55||Math.abs(sx-slot.x)>12)return null;
 const amount=clip((Math.min(slot.z,out.z)-5.5)/5.2,0,1)*Math.min(slot.steady,out.steady);
 if(amount<.055)return null;
 return {x:side*clip(slot.x*.86+out.x*.14,3.25,23),roof:Math.min(room+6,slot.z+slot.speed*.17+3.0),amount};
}
function patch(src){
 const once=(a,b)=>{assert.equal(src.split(a).length,2,a);src=src.replace(a,b);};
 const start='function competitiveZoneTarget(';
 once(start,reversibleSeamShade.toString()+'\n'+start);
 const vars='let sim=[],limit=MAX_LIVE,contactTime=null,contactRusher=null;';
 once(vars,vars+'const shadeTicks=[];');
 const pre='cv.forEach((p,i)=>{const cognition=';
 once(pre,`
 const shadeAim=new Map();
 if(s[5]==='Cover 2'&&difficulty>1.05&&!scenarioInfo?.tracking&&!scenarioInfo?.practiceCoverTwo&&!scenarioInfo?.practiceCoverThree&&!calledRun&&passStyle==='standard'&&!extended&&goal()>=30&&time>.52){
  const older=sim[Math.max(0,j-Math.round((iq.recognition+.24)/DT))].rx;
  const mask=a=>a.map((p,k)=>isBlocker(k)?null:p),here=sim[j].cv;
  for(const side of [-1,1]){
   const c=bases.reduce((best,b,k)=>!flags[k]&&zoneEligible[k]&&b.x*side>=15&&(best<0||b.x*side>bases[best].x*side)?k:best,-1);
   const h=bases.findIndex((b,k)=>flags[k]&&zoneEligible[k]&&b.x*side>0);
   const plan=reversibleSeamShade(mask(recognized),mask(priorRecognized),mask(older),here[c],here[h],side,goal());
   if(plan&&h>=0)shadeAim.set(h,plan);
  }
 }
 if(shadeAim.size)shadeTicks.push(time);
 ${pre}`);
 const end='if(extended&&side!==0&&time>ex+.40';
 once(end,`if(shadeAim.has(i)){
  const a=shadeAim.get(i),shift=cl((a.x-target.x)*.68,-2.65,2.65)*a.amount;
  target=P(target.x+shift,Math.min(goal()+6,target.z+cl(a.roof-target.z,0,1.15)*a.amount));
 }${end}`);
 once('return {release:at,available:true,contactTime,limit,candidates};',
      'return {release:at,available:true,contactTime,limit,candidates,exchangeBeforeRelease:shadeTicks.some(t=>t<=at),exchangeSnaps:shadeTicks.length};');
 return src;
}
module.exports={patch,reversibleSeamShade};
