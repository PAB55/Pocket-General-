'use strict';
(function(scope){
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 // Same perspective transform as the existing GPU field shader.
 function cameraFor(mode,qz,spot){
  if(!['wide','qb','detail'].includes(mode)||!Number.isFinite(qz)||!Number.isFinite(spot))throw Error('Invalid camera');
  const depth=mode==='wide'?60:mode==='detail'?28:48;
  const low=mode==='wide'?-14:clamp(qz-9,-19,-5);
  return {top:low+depth,depth,spot};
 }
 function project(x,z,w,h,camera){
  const u=(camera.top-z)/camera.depth,den=1-.32*u,v=.68*u/den;
  return {x:w/2+x*((w-4)/(160/3))*(.83+.17*v),y:h*v,scale:.68/den};
 }
 function sampleMotion(timeline,time,pose,prior,next,out){
  const lo=Math.max(0,time-.05),hi=Math.min(timeline.limit,time+.05);
  timeline.sampleInto(time,pose);timeline.sampleInto(lo,prior);timeline.sampleInto(hi,next);
  const dt=hi-lo;
  for(let i=0;i<pose.length/2;i++){
   const j=i*2,vx=dt>0?(next[j]-prior[j])/dt:0,vz=dt>0?(next[j+1]-prior[j+1])/dt:0;
   out[j]=vx;out[j+1]=vz;
  }
  return out;
 }
 function paintField(ctx,w,h,camera,need=8){
  const p=(x,z)=>project(x,z,w,h,camera),edge=80/3,low=camera.top-camera.depth,spot=camera.spot;
  ctx.fillStyle='#293e35';ctx.fillRect(0,0,w,h);
  function quad(a,b,c,d,color){ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(a.x,a.y);for(const v of [b,c,d])ctx.lineTo(v.x,v.y);ctx.closePath();ctx.fill();}
  function line(x1,z1,x2,z2,color,width=1){const a=p(x1,z1),b=p(x2,z2);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();}
  const start=Math.max(-10,Math.floor((spot+low)/5)*5),end=Math.min(110,Math.ceil((spot+camera.top)/5)*5);
  for(let y=start;y<end;y+=5){
   const a=Math.max(y,spot+low)-spot,b=Math.min(y+5,spot+camera.top)-spot;
   if(b<=a)continue;
   quad(p(-edge,a),p(edge,a),p(edge,b),p(-edge,b),y<0||y>=100?'#24543c':Math.abs(y/5)%2?'#326e4d':'#2b6546');
  }
  for(let y=Math.max(0,Math.ceil(spot+low));y<=Math.min(100,spot+camera.top);y++){
   const z=y-spot;
   if(y%5===0)line(-edge,z,edge,z,'#e8f1e5',y%10===0?1.6:1);
   for(const x of [-26,-3.083,3.083,26])line(x-.4,z,x+.4,z,'#d2e2d2',.75);
  }
  for(const x of [-edge,edge])line(x,Math.max(-10-spot,low),x,Math.min(110-spot,camera.top),'#f0f5e9',2);
  line(-edge,0,edge,0,'#70c7ff',2);
  if(spot+need<100)line(-edge,need,edge,need,'#f5d573',2);
 }
 // Display-only contact pose. World anchors never move and no future replay frame is read.
 const CONTACT={free:0,block:1,cut:2,broken:3,tackle:4,runnerThrough:5,runnerDown:6};
 function createRunPose(size=22){
  return {kind:new Uint8Array(size),partner:new Int8Array(size),weight:new Float32Array(size)};
 }
 function sampleRunPose(timeline,time,positions,out){
  const {kind,partner,weight}=out;
  kind.fill(CONTACT.free);partner.fill(-1);weight.fill(0);
  if(!timeline.blocksAt){
   const tackler=timeline.play?.sackRusher;
   if(Number.isInteger(tackler)&&tackler>0&&tackler<kind.length&&time>=timeline.limit-.18){
    const w=clamp((time-(timeline.limit-.18))/.18,0,1);
    kind[0]=CONTACT.runnerDown;partner[0]=tackler;weight[0]=w;
    kind[tackler]=CONTACT.tackle;partner[tackler]=0;weight[tackler]=w;
   }
   return out;
  }
  const gap=(a,b)=>Math.hypot(positions[a*2]-positions[b*2],positions[a*2+1]-positions[b*2+1]);
  const write=(i,k,j,w)=>{
   if(k<kind[i]||k===kind[i]&&partner[i]>=0&&j>=0&&gap(i,partner[i])<=gap(i,j))return;
   kind[i]=k;partner[i]=j;weight[i]=w;
  };
  const blocks=timeline.blocksAt(time),earlier=blocks.length?timeline.blocksAt(time-.05):[];
  for(const [a,b] of blocks){
   const w=earlier.some(([i,j])=>i===a&&j===b)?1:.65;
   write(a,CONTACT.block,b,w);write(b,CONTACT.block,a,w);
  }
  const runner=timeline.play.owner;
  for(const e of timeline.events){
   const age=time-e.at;if(age< -1e-8||age>.34)continue;
   const w=clamp(1-age/.34,0,1);
   if(e.kind==='cut')write(runner,CONTACT.cut,-1,w*.85);
   else if(e.kind==='broken'){
    write(e.defender,CONTACT.broken,runner,w);write(runner,CONTACT.runnerThrough,-1,w*.8);
   }else{
    write(e.defender,CONTACT.tackle,runner,w);write(runner,CONTACT.runnerDown,e.defender,w);
   }
  }
  return out;
 }
 function paintPlayers(ctx,timeline,pose,motion,w,h,camera,locomotion=null,contact=null){
  // Painter order: farthest downfield first, foreground players on top.
  // Both Canvas and GPU sprite paths use the same stable depth order.
  const order=Array.from({length:timeline.entities.length},(_,i)=>i).sort((a,b)=>pose[b*2+1]-pose[a*2+1]||a-b);
  for(const i of order){
   const e=timeline.entities[i],j=i*2,p=project(pose[j],pose[j+1],w,h,camera);
   if(p.y<-20||p.y>h+20||p.x<-20||p.x>w+20)continue;
   const k=i*8,vx=locomotion?locomotion[k]:motion[j],vz=locomotion?locomotion[k+1]:motion[j+1],speed=locomotion?locomotion[k+2]:Math.hypot(vx,vz),next=project(pose[j]+vx*.08,pose[j+1]+vz*.08,w,h,camera);
   let angle=locomotion||speed>.15?Math.atan2(next.y-p.y,next.x-p.x):e.team==='offense'?-Math.PI/2:Math.PI/2;
   const kind=contact?.kind[i]||0,partner=contact?.partner[i]??-1,weight=contact?.weight[i]||0;
   const braced=kind===CONTACT.block||kind===CONTACT.tackle,down=kind===CONTACT.runnerDown,offBalance=kind===CONTACT.broken,cut=kind===CONTACT.cut||kind===CONTACT.runnerThrough;
   if(partner>=0&&partner!==i){
    const b=project(pose[partner*2],pose[partner*2+1],w,h,camera),dx=b.x-p.x,dy=b.y-p.y;
    if(Math.hypot(dx,dy)>.001){
     const facing=Math.atan2(dy,dx)+(offBalance||down?Math.PI:0);
     angle+=Math.atan2(Math.sin(facing-angle),Math.cos(facing-angle))*weight;
    }
   }
   const r=(e.id==='QB'?7.3:5.8)*p.scale,stretch=clamp(speed/10,0,1)*.23*(braced?1-.75*weight:1);
   const livePlant=locomotion?locomotion[k+6]:0,plant=braced||cut?Math.max(livePlant,weight):livePlant;
   const stride=(locomotion?locomotion[k+7]:0)*(braced||down||offBalance?1-.9*weight:cut?1-.5*weight:1);
   const phase=locomotion?locomotion[k+5]*2*Math.PI/2.2:0,swing=Math.sin(phase)*stride;
   ctx.fillStyle='#10251eaa';ctx.beginPath();ctx.ellipse(p.x+1,p.y+2,r*1.1,r*.72,0,0,Math.PI*2);ctx.fill();
   ctx.save();ctx.translate(p.x,p.y);ctx.rotate(angle+(offBalance?.34*weight:0));
   if(locomotion||braced||down||offBalance){
    // Feet and arms are schematic gait cues, anchored to the physics position.
    const spread=r*(.42+.19*plant);ctx.fillStyle=e.team==='offense'?'#829c99':'#963b49';
    for(const side of [-1,1]){ctx.beginPath();ctx.ellipse(-r*(.50+side*swing*.43),side*spread,r*.34,r*.22,0,0,Math.PI*2);ctx.fill();ctx.beginPath();ctx.ellipse(braced?r*(.45+weight*.72):r*side*swing*.38,side*r*(braced?.62:.88),r*(braced?.4:.28),r*.19,0,0,Math.PI*2);ctx.fill();}
   }
   ctx.fillStyle=e.id==='QB'?'#ffd374':e.team==='offense'?'#f3f7f5':'#ed7175';
   ctx.beginPath();ctx.ellipse(0,0,r*(1+stretch)*(1-.18*plant+(down?.48*weight:0)),r*.83*(1+.10*plant-(down?.30*weight:offBalance?.08*weight:0)),0,0,Math.PI*2);ctx.fill();
   ctx.fillStyle=e.team==='offense'?'#263b34':'#7f2630';ctx.beginPath();ctx.ellipse(r*(.55+(braced?.19*weight:down?.22*weight:0)),0,r*.35,r*.44,0,0,Math.PI*2);ctx.fill();ctx.restore();
  }
 }
 function paintBall(ctx,ball,w,h,camera){
  const p=project(ball[0],ball[1],w,h,camera),r=Math.max(2.2,3.2*p.scale),y=p.y-Math.max(0,ball[2])*4*p.scale;
  if(p.x<-15||p.x>w+15||y<-15||p.y>h+15)return;
  ctx.fillStyle='#10251e88';ctx.beginPath();ctx.ellipse(p.x,p.y,r*1.2,r*.58,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#f8e8cc';ctx.beginPath();ctx.ellipse(p.x,y,r*1.25,r*.87,-.35,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#8c491f';ctx.beginPath();ctx.ellipse(p.x,y,r,r*.65,-.35,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#fff3df';ctx.beginPath();ctx.ellipse(p.x,y,r*.46,r*.15,-.35,0,Math.PI*2);ctx.fill();
 }
 function paintRunEvidence(ctx,timeline,time,pose,w,h,camera){
  if(!timeline.blocksAt)return;
  const at=i=>project(pose[i*2],pose[i*2+1],w,h,camera);
  const segment=(a,b,color,width)=>{ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();};
  for(const [i,j] of timeline.blocksAt(time)){const a=at(i),b=at(j);segment({x:a.x,y:a.y+5},{x:b.x,y:b.y+5},'#f4c870c0',2.15);}
  for(const e of timeline.events){
   const age=time-e.at;if(age< -1e-8||age>(e.kind==='cut'?.30:.42))continue;
   const origin=project(e.x,e.z,w,h,camera);
   if(e.kind==='cut'){
    const target=project(e.targetX,e.targetZ,w,h,camera),dx=target.x-origin.x,dy=target.y-origin.y,len=Math.hypot(dx,dy);
    if(len>1){const scale=Math.min(19,len)/len;segment(origin,{x:origin.x+dx*scale,y:origin.y+dy*scale},'#87f4c7e8',2.8);}
   }else{
    const other=at(e.defender),color=e.kind==='broken'?'#8df5c5d9':'#ff8779e8';
    segment(origin,other,color,3.2);
    for(const side of [-1,1])segment({x:origin.x+side*8,y:origin.y+5},{x:origin.x+side*10,y:origin.y+1},color,1.65);
   }
  }
 }
 function yardLabels(camera){
  const labels=[];
  for(let y=Math.max(10,Math.ceil((camera.spot+camera.top-camera.depth)/10)*10);y<=Math.min(90,camera.spot+camera.top);y+=10)labels.push({z:y-camera.spot,value:String(Math.min(y,100-y))});
  return labels;
 }
 const api={cameraFor,project,sampleMotion,paintField,paintPlayers,paintBall,paintRunEvidence,createRunPose,sampleRunPose,CONTACT,yardLabels};
 if(typeof module!=='undefined')module.exports=api;else scope.PGEngine2Scene=api;
})(typeof window!=='undefined'?window:globalThis);
