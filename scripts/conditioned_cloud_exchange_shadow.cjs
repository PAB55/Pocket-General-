'use strict';
const assert=require('node:assert/strict');
function conditionedCloudExchange(now,prev,older,corner,safety,side,room,mature=false){
 if(!corner||!safety||Math.abs(side)!==1||room<30)return null;
 const cap=(n,a,b)=>Math.max(a,Math.min(b,n)),stems=[];
 for(let i=0;i<now.length;i++){
  const a=now[i],b=prev[i],c=older[i];if(!a||!b||!c||a.z<-12)continue;
  const x=a.x*side,u=(a.z-b.z)/.12,v=(b.z-c.z)/.12,dx=(a.x-b.x)*side/.12;
  if(x>=(mature?9:10)&&a.z>=-3&&a.z<=8&&u<4.4&&dx>-.75)return null; // Honor the flat.
  if(x>=3.4&&a.z>=(mature?10.2:4.8)&&a.z<=room-2&&Math.min(u,v)>=5&&Math.abs(dx)<=Math.min(u,v)*.88)
   stems.push({i,x,z:a.z,speed:Math.min(u,v)});
 }
 stems.sort((a,b)=>b.x-a.x);
 const out=stems[0];if(!out||out.x<14||out.z<6)return null;
 const inside=stems.find(p=>p.x<=out.x-5&&p.x<=15&&Math.abs(p.z-out.z)<=5);
 if(!inside)return null;
 // A corner who has already lost the outside receiver can't claim he is carrying him.
 const cornerX=corner.x*side,safetyX=safety.x*side;
 if(out.z-corner.z>2.1||Math.abs(cornerX-out.x)>4||Math.hypot(cornerX-out.x,corner.z-out.z)>4.8)return null;
 if(safety.z<inside.z-.7||Math.abs(safetyX-inside.x)>12)return null;
 return {corner:{x:cap(out.x-.85,13,25.5)*side,z:cap(out.z+out.speed*.19+1.2,6,room+4)},
  safety:{x:cap(inside.x*.78+out.x*.22,3,24)*side,z:cap(inside.z+inside.speed*.22+3.1,8,room+6)},
  out:out.i,inside:inside.i};
}
function patch(src,{reportOnly=false,mature=false}={}){
 const once=(a,b)=>{assert.equal(src.split(a).length,2,a);src=src.replace(a,b);};
 const start="function competitiveZoneTarget(";
 once(start,conditionedCloudExchange.toString()+'\n'+start);
 const vars='let sim=[],limit=MAX_LIVE,contactTime=null,contactRusher=null;';
 once(vars,vars+'const exchangeTicks=[];');
 const pre='cv.forEach((p,i)=>{const cognition=';
 once(pre,`
 const exchangeAim=new Map();
 if(s[5]==='Cover 2'&&difficulty>1.05&&!scenarioInfo?.tracking&&!scenarioInfo?.practiceCoverTwo&&!scenarioInfo?.practiceCoverThree&&!calledRun&&passStyle==='standard'&&!extended&&goal()>=30&&time>.52){
  const older=sim[Math.max(0,j-Math.round((iq.recognition+.24)/DT))].rx;
  const mask=a=>a.map((p,k)=>isBlocker(k)?null:p),here=sim[j].cv;
  for(const side of [-1,1]){
   const c=bases.reduce((best,b,k)=>!flags[k]&&zoneEligible[k]&&b.x*side>=15&&(best<0||b.x*side>bases[best].x*side)?k:best,-1);
   const h=bases.findIndex((b,k)=>flags[k]&&zoneEligible[k]&&b.x*side>0);
   const plan=conditionedCloudExchange(mask(recognized),mask(priorRecognized),mask(older),here[c],here[h],side,goal(),${mature});
   if(plan){exchangeAim.set(c,{p:plan.corner,weight:.70});exchangeAim.set(h,{p:plan.safety,weight:.82});}
  }
 }
 if(exchangeAim.size)exchangeTicks.push(time);
 ${pre}`);
 const end='if(extended&&side!==0&&time>ex+.40';
 if(!reportOnly)once(end,`if(exchangeAim.has(i)){
  const a=exchangeAim.get(i),z=deep?Math.max(target.z,a.p.z):a.p.z;
  const lateral=cl(a.p.x-target.x,-4,4),vertical=cl(z-target.z,-1.9,4.6);
  target=P(target.x+lateral*a.weight,target.z+vertical*a.weight);
 }${end}`);
 once('return {release:at,available:true,contactTime,limit,candidates};',
      'return {release:at,available:true,contactTime,limit,candidates,exchangeBeforeRelease:exchangeTicks.some(t=>t<=at),exchangeSnaps:exchangeTicks.length};');
 return src;
}
module.exports={patch,conditionedCloudExchange};
