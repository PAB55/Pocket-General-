'use strict';
(function(scope){
 const names=Object.freeze(['X','H','Y','Z','RB']);
 const minTick=30,maxTick=480,hz=60;
 function select(time,limit,receiver){
  if(!Number.isFinite(time)||!Number.isFinite(limit)||time>=limit||
   !Number.isInteger(receiver)||receiver<0||receiver>=names.length)return null;
  const releaseTick=Math.floor(time*hz+1e-9);
  if(releaseTick<minTick||releaseTick>=maxTick)return null;
  return Object.freeze({receiver,releaseTick});
 }
 function liveTick(time,limit){
  if(!Number.isFinite(time)||!Number.isFinite(limit)||time>=limit)return null;
  const tick=Math.floor(time*hz+1e-9);
  return tick>=minTick&&tick<maxTick?tick:null;
 }
 function escape(time,limit,direction){
  const tick=liveTick(time,limit);
  return tick===null||![-1,0,1].includes(direction)?null:{kind:'render-timeline',escape:{tick,direction}};
 }
 function throwAway(time,limit,x){
  const releaseTick=liveTick(time,limit);
  return releaseTick===null||!Number.isFinite(x)||Math.abs(x)<=6.5?null:{kind:'render-pass-timeline',receiver:null,type:'away',releaseTick};
 }
 function pass(choice,type){
  if(!choice||!['bullet','touch','lob'].includes(type))return null;
  return {kind:'render-pass-timeline',receiver:choice.receiver,type,releaseTick:choice.releaseTick};
 }
 function expire(limit){
  if(!(Number.isFinite(limit)&&limit>0&&limit<=maxTick/hz))throw Error('Invalid playable pocket');
  return {kind:'render-pass-timeline',receiver:0,type:'bullet',releaseTick:Math.max(minTick,Math.min(maxTick,Math.ceil(limit*hz)))};
 }
 function advance(time,last,now,limit){
  const stamp=last===null?now:Math.max(last,now);
  return {stamp,time:last===null?time:Math.min(limit,time+Math.min(50,stamp-last)/1000)};
 }
 // A coaching cue based on rush geometry already on screen, not the
 // simulator's future contact time or the quality of a passing option.
 function pressure(entities,now,previous,dt){
  if(!entities||!now||!previous||!Number.isFinite(dt)||dt<=0)return {level:'clear',lane:null,rusher:null};
  const qx=now[0],qz=now[1],px=previous[0],pz=previous[1];
  let best=null;
  for(let i=1;i<entities.length;i++){
   if(entities[i].role!=='RUSH')continue;
   const x=now[2*i]-qx,z=now[2*i+1]-qz,gap=Math.hypot(x,z);
   if(gap>5.4)continue;
   const old=Math.hypot(previous[2*i]-px,previous[2*i+1]-pz),closing=(old-gap)/dt;
   let shield=false;
   for(let j=1;j<entities.length;j++){
    if(entities[j].role!=='OL')continue;
    const bx=now[2*j]-qx,bz=now[2*j+1]-qz,across=(bx*x+bz*z)/(gap*gap||1);
    if(across>.12&&across<.98&&Math.hypot(bx-x,bz-z)<1.55&&Math.hypot(bx-x*across,bz-z*across)<.72){shield=true;break;}
   }
   const level=gap<=2.25&&(!shield||gap<1.1)?2:!shield&&((gap<4.6&&closing>1.1)||gap<2.9)?1:0;
   if(!level||best&&(best.level>level||best.level===level&&best.gap<=gap))continue;
   best={level,gap,lane:x<-.95?'left':x>.95?'right':'middle',rusher:i};
  }
  return best?{level:best.level===2?'pressure':'closing',lane:best.lane,rusher:best.rusher}:{level:'clear',lane:null,rusher:null};
 }
 const api={names,select,escape,throwAway,pass,expire,advance,pressure,hz};
 if(typeof module!=='undefined')module.exports=api;else scope.PGEngine2QB=api;
})(typeof window!=='undefined'?window:globalThis);
