'use strict';
(function(scope){
 const clamp=(v)=>Math.max(0,Math.min(1,Number.isFinite(v)?v:0));
 const hex=(s,fallback)=>/^#[\da-f]{6}$/i.test(s||'')?[1,3,5].map(i=>parseInt(s.slice(i,i+2),16)):fallback;
 function palette(u){
  return [hex(u.jersey,[230,237,240]),hex(u.helmet,[233,178,65]),hex(u.trim,[190,204,213]),hex(u.pants,[68,86,105]),[224,173,138]];
 }
 const ease=v=>{const x=clamp(v);return x*x*(3-2*x);};
 // Use two causal velocity samples. Slowdowns keep the prior heading and hard cuts
 // turn through the planted foot rather than snapping to the stance heading.
 function presentationMotion(m,def){
  const home=def?Math.PI:0,f=m?.facingEvidence;
  if(!f)return null;
  const {vx,vz,px,pz,pace,oldPace}=f,has=pace>.035,had=oldPace>.035;
  const previous=had?Math.atan2(px,pz):home;
  const current=has?Math.atan2(vx,vz):previous;
  const raw=current-previous,sin=Math.sin(raw),cos=Math.cos(raw);
  // Break a near-exact 180° reversal consistently, without trusting noise in sin.
  const delta=cos<-.9995&&Math.abs(sin)<.032?Math.PI:Math.atan2(sin,cos);
  const rotate=has?had?.20+.67*ease(pace/Math.max(.10,pace+oldPace)):.75:0;
  const carry=previous+delta*rotate,confidence=ease(Math.max(pace,oldPace*.64)/.95);
  const heading=home+Math.atan2(Math.sin(carry-home),Math.cos(carry-home))*confidence;
  const plant=Math.max(clamp(m.plant),had&&has?.91*ease((Math.abs(delta)-.32)/1.32)*ease(Math.min(pace,oldPace)/4.5):0);
  return {x:Math.sin(heading),z:Math.cos(heading),plant};
 }
 // Maps the already-rendered production snapshot to a mesh. The bridge does
 // not read or update the worker, ball, play clock, hit targets or scoring.
 function frame(q,qPose,players,uniforms,time=null,handoffAt=null,refinedMotion=false,reduced=false,causalTrack=null){
  if(!q||!Array.isArray(players)||players.length!==21)return null;
  const records=[{p:q,pose:qPose,qb:true},...players],entities=[],xy=new Float32Array(44),motion=new Float32Array(176),weights=new Float32Array(22),kind=new Uint8Array(22),partner=new Int8Array(22).fill(-1);
  const offense=palette(uniforms.offense),defense=palette(uniforms.defense);
  const causal=refinedMotion&&!reduced&&Array.isArray(causalTrack)&&causalTrack.length===records.length&&causalTrack.every(p=>['x','z','travel','plant','pace','brace'].every(k=>Number.isFinite(p?.[k])));
  // The authoritative game still draws the ball. Here possession changes the body pose only.
  const groundGait=causal&&causalTrack.every(p=>['gait','vx','vz'].every(k=>Number.isFinite(p?.[k])));
  const footLocks=groundGait&&causalTrack.every(p=>p.footLock?.feet?.length===2)?causalTrack.map(p=>p.footLock):null;
  const hasHandoff=Number.isFinite(time)&&Number.isFinite(handoffAt);
  const carrying=records.filter(x=>x.pose?.carry===true);
  // A physical fake uses the exchange reach but never switches possession.
  // The game remains authoritative for ball rendering and pass release.
  const fake=!reduced&&!hasHandoff&&carrying.length===0?clamp(qPose?.fakeMeshReach):0;
  const rb=hasHandoff||fake>0?records.findIndex(x=>x.i===4):-1;
  // Keep QB grip synchronized with the actual held-ball marker; this is
  // presentation evidence, not an extra possession event or football.
  // Do not suppress the physical fake by adding it to the run-carrier list.
  const held=qPose?.qbHeld===true&&(!hasHandoff||time<handoffAt);
  const owner=carrying.length===1?records.indexOf(carrying[0]):rb>0&&(fake>0||time<handoffAt)||held?0:-1;
  const exchange=rb>0?(fake>0?fake:clamp(1-Math.abs(time-handoffAt)/(time<handoffAt?.20:.25))):0;
  // Consume only the production event-pose evidence. No ball ownership is
  // synthesized on a failed reception or a defender's deflection.
  // One actor at a time: retain the same pose contract in both live play and
  // replay. Scan in the existing player loop rather than allocate filter lists.
  let missReceiver=-1,tipDefender=-1,catchReceiver=-1,misses=0,tips=0,catches=0;
  const reachAllowed=!reduced&&owner<0&&exchange===0;
  for(let i=0;i<records.length;i++){
   const a=records[i],j=i*2,k=i*8,m=a.pose||{};
   if(!Number.isFinite(a.p?.x)||!Number.isFinite(a.p?.z))return null;
   if(reachAllowed&&!m.carry&&!a.qb){
    if(!a.d&&!a.l&&clamp(m.missBlend)>0){missReceiver=i;misses++;}
    if(a.d&&clamp(m.tipBlend)>0){tipDefender=i;tips++;}
    if((a.d||!a.l)&&clamp(m.catchBlend)>0){catchReceiver=i;catches++;}
   }
   const role=a.qb?'QB':a.l?(a.d?'RUSH':'OL'):'SKILL';
   const handoffGuard=rb===i&&groundGait?(fake>0?fake:ease((time-handoffAt+.36)/.16)*(1-ease((time-handoffAt-.25)/.16))):0;
   entities.push({id:a.qb?'QB':role+i,team:a.d?'defense':'offense',role,palette:a.d?defense:offense,
    ...(groundGait&&Number.isFinite(m.armGuard)?{armGuard:Math.max(clamp(m.armGuard),handoffGuard,m.carry||m.tackleActor||m.tackle?1:0)}:{}),...(groundGait&&m.carry&&m.carryFree>0&&role==='SKILL'&&!m.tackleActor&&!m.tackle&&!m.catchBlend&&!m.missBlend&&!m.tipBlend&&!m.meshReach?{carryFree:clamp(m.carryFree)}:{})});
   xy[j]=a.p.x;xy[j+1]=a.p.z;
   const c=causal?causalTrack[i]:null,revised=refinedMotion&&!c?presentationMotion(m,!!a.d):null,h=c||revised||(m.pace>.2&&m.heading?m.heading:{x:0,z:a.d?-1:1});
   motion[k]=h.x;motion[k+1]=h.z;
   if(groundGait){motion[k+2]=c.vx*h.x+c.vz*h.z;motion[k+3]=c.vx*h.z-c.vz*h.x;motion[k+4]=c.gait;}
   motion[k+5]=c?c.travel:Number.isFinite(m.cycle)?m.cycle*(2.2/(2*Math.PI)):0;
   motion[k+6]=c?Math.max(clamp(c.plant),clamp(m.rollPlant)):revised?.plant??clamp(m.plant);motion[k+7]=c?clamp(c.pace/8.5):clamp(m.run);
   const contactIndex=m.contact?records.findIndex(x=>x.p===m.contact):-1;
   if(refinedMotion){
    if(m.tackle>0&&(m.carry||!m.tackleActor)){kind[i]=6;weights[i]=ease(m.tackle);}
    else if(m.tackleActor>0){kind[i]=4;weights[i]=ease(m.tackleActor);partner[i]=contactIndex;}
    else if(c&&(a.l||m.runContactTrace)&&c.brace>.001){kind[i]=1;weights[i]=.68*clamp(c.brace);}
    else if(!c&&(a.l||m.runContactTrace)&&m.engaged&&contactIndex>=0){const d=Math.hypot(a.p.x-m.contact.x,a.p.z-m.contact.z);kind[i]=1;weights[i]=.68*ease((1.95-d)/.82);partner[i]=contactIndex;}
   }else if(m.carry&&m.tackle>0){kind[i]=6;weights[i]=clamp(m.tackle);}
   else if(m.tackleActor>0){kind[i]=4;weights[i]=clamp(m.tackleActor);partner[i]=contactIndex;}
   else if(m.tackle>.7){kind[i]=6;weights[i]=clamp(m.tackle);}
   else if((a.l||m.runContactTrace)&&m.engaged){kind[i]=1;weights[i]=.68;partner[i]=contactIndex;}
  }
  if(misses!==1||tips)missReceiver=-1;
  if(tips!==1||misses)tipDefender=-1;
  if(catches!==1||misses||tips)catchReceiver=-1;
  return {timeline:{entities},xy,motion,contact:{kind,partner,weight:weights},action:{owner,showBall:false,...(refinedMotion&&Number.isFinite(time)&&time>=0&&time<.45?{readyStance:1-ease(time/.45)}:{}),...(causal?{causalFacing:true}:{}),...(groundGait?{groundGait:true}:{}),...(footLocks?{footLocks}:{}),exchangeWith:rb,exchange,catching:owner>0?clamp(records[owner].pose?.catchBlend):0,throwing:clamp(qPose?.throwBlend),missReceiver,missBlend:missReceiver>=0?clamp(records[missReceiver].pose?.missBlend):0,tipDefender,tipBlend:tipDefender>=0?clamp(records[tipDefender].pose?.tipBlend):0,catchReceiver,catchReach:catchReceiver>=0?clamp(records[catchReceiver].pose?.catchBlend):0}};
 }
 // Blend only observed camera targets with tapered weights. The camera
 // eases into and out of a follow without reacting to a single hard edge.
 const followWeights=Array.from({length:12},(_,i)=>{const a=i/12,b=(i+1)/12;return b*b*(3-2*b)-a*a*(3-2*a);});
 function broadcastWindow(at,home,windowAt){
  const now=Math.max(0,at);
  let traveled=0;
  for(let i=0;i<followWeights.length;i++){
   const age=.30*(i+.5)/followWeights.length;
   traveled+=(windowAt(Math.max(0,now-age))-home)*followWeights[i];
  }
  return home+traveled;
 }
 const api={frame,presentationMotion,broadcastWindow};
 if(typeof module!=='undefined')module.exports=api;else scope.PGEngine2LivePreview=api;
})(typeof window!=='undefined'?window:globalThis);
