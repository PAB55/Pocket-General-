'use strict';
const assert=require('assert/strict'),fs=require('fs'),root=require('path').resolve(__dirname,'..'),base=process.env.BASELINE_ROOT||root,W=require(root+'/engine/simulation-worker'),T=require(root+'/engine/engine2-timeline'),G=require(root+'/engine/tactical-locomotion'),F=require(root+'/engine/engine2-ground-contacts'),B=require(root+'/engine/engine2-live-preview'),M=require(root+'/engine/engine2-players3d'),S=require(root+'/engine/engine2-skinned-quarterback'),R=require(root+'/engine/engine2-resident-mesh'),Team=require(root+'/engine/engine2-skinned-team'),oldM=require(base+'/engine/engine2-players3d'),oldR=require(base+'/engine/engine2-resident-mesh'),data=require(base+'/data/diagnostics/carry-arm-v1.json');
const html=fs.readFileSync(root+'/index.html','utf8'),cl=(x,a,b)=>Math.max(a,Math.min(b,x)),eventPose=new Function('cl',html.slice(html.indexOf('function eventPose('),html.indexOf('// Animate only a nearby opponent at the resolved tackle'))+'return eventPose')(cl);
const compareBaseline=base!==root;
const A=oldR.createFrame(),AR=oldR.createFrame(),C=R.createFrame(),P=R.createFrame(),stats={frames:0,weighted:0,rigid:0,packed:0,cleared:0,exactRows:0};
function project(x,z,w,h,camera){const u=(camera.top-z)/camera.depth,den=1-.32*cl(u,-.5,1.15),k=.70/den,v=.68*u/den;return {x:w/2+x*((w-4)/(160/3))*(.83+.17*v),y:h*v,scale:k};}
function prove(palm,v,rig,w,h,cam,hor,vert){
 const [bx,by,bz]=rig.ballPoint,angle=rig.angle,j=v.action.owner*2,wx=v.xy[j]+(Math.cos(angle)*bx+Math.sin(angle)*bz)*hor,wz=v.xy[j+1]+(-Math.sin(angle)*bx+Math.cos(angle)*bz)*hor,p=project(wx,wz,w,h,cam),y=p.y-by*w/(160/3)*(.52+p.scale*.95)*vert;
 assert(Math.abs(palm.x-p.x)<1e-8&&Math.abs(palm.y-y)<1e-8&&Math.abs(palm.worldX-wx)<1e-8&&Math.abs(palm.worldZ-wz)<1e-8);
}
for(const item of data.cases){
 const raw=W.calculateSimulation(item.input,item.job);assert.deepEqual(raw.play,item.play);assert.equal(raw.limit,item.limit);
 const c=raw.version===3?T.createRunTimeline(raw):T.createPlayTimeline(raw),p=c.play,at=raw.version===3?p.mesh:p.arrival,roles=c.entities.map(e=>e.role==='QB'?'qb':e.role==='OL'?'ol':e.role==='RUSH'?'ru':e.role==='COVER'?'cv':'rx'),cvN=roles.filter(r=>r==='cv').length,idx=i=>roles.slice(0,i).filter(r=>r===roles[i]).length,pickDef=roles[p.owner]==='cv'?idx(p.owner):roles[p.owner]==='ru'?cvN+idx(p.owner):null;
 const event=raw.version===3?{i:4,result:'HANDOFF',catchAt:at,end:c.limit,runFrames:[{}],deadReason:p.reason}:{i:p.receiver,result:p.result,release:p.release,catchAt:at,end:c.limit,runFrames:[{}],deadReason:p.reason,pickDef};
 const xy=c.createPose(),read=t=>{c.sampleInto(t,xy);return c.entities.map((_,i)=>({x:xy[2*i],z:xy[2*i+1]}))},track=G.createTrack(roles,read,null,true),feet=F.create(roles,read,track),order=[0,...['cv','ru','ol','rx'].flatMap(r=>roles.map((x,i)=>x===r?i:-1).filter(i=>i>=0))];
 const times=[at-.02,at,at+.04,at+.12,at+.4,at+.65,Math.max(at,c.limit-.02)].filter(t=>t>=0&&t<=c.limit);
 for(const t of times){
  const pts=read(t),m=track(t),f=feet(t),mp=i=>({pace:m[i].pace,run:Math.min(1,m[i].pace/8.5),heading:{x:m[i].x,z:m[i].z},plant:m[i].plant,...eventPose(event,t,roles[i],idx(i),cvN)}),players=order.slice(1).map(i=>({p:pts[i],d:roles[i]==='cv'||roles[i]==='ru',l:roles[i]==='ol'||roles[i]==='ru',i:roles[i]==='rx'?idx(i):-1,pose:mp(i)})),v=B.frame(pts[0],mp(0),players,{offense:{},defense:{}},t,raw.version===3?at:null,true,false,order.map(i=>({...m[i],footLock:f[i]})));
  const own=v.action.owner,carrier=own>0?order[own]:0,cam={top:pts[carrier].z+24,depth:58},w=420,h=378,args=[v,M,w,h,cam,project,S,Team];
  const a=oldR.buildInto(A,...args),z=R.buildInto(C,...args);assert.deepEqual(a.counts,z.counts);for(let j=0;j<a.counts.length;j++)assert.deepEqual(a.streams[j].slice(0,a.counts[j]*R.stride),z.streams[j].slice(0,z.counts[j]*R.stride));assert.deepEqual(a.silhouettes,z.silhouettes);assert.deepEqual(a.teamSkin.actors,z.teamSkin.actors);assert.deepEqual(a.teamSkin.matrixTexture,z.teamSkin.matrixTexture);stats.exactRows+=330*3;stats.frames++;
  const rigid=R.buildInto(P,v,M,w,h,cam,project),oldRigid=oldR.buildInto(AR,v,M,w,h,cam,project);assert.deepEqual(rigid.counts,oldRigid.counts);for(let j=0;j<rigid.counts.length;j++)assert.deepEqual(rigid.streams[j].slice(0,rigid.counts[j]*R.stride),oldRigid.streams[j].slice(0,oldRigid.counts[j]*R.stride));assert.deepEqual(rigid.silhouettes,oldRigid.silhouettes);
  const opts=[v.timeline,v.xy,v.motion,v.contact,w,h,cam,project,v.action,true,true,'pads-motion',{horizontal:1.42,vertical:1.18}],packed=M.buildFaces(...opts),oldPacked=oldM.buildFaces(...opts);assert.deepEqual(packed.faces,oldPacked.faces);assert.deepEqual(packed.silhouettes,oldPacked.silhouettes);
  if(own>0&&z.teamSkin.actors[own]>=0){
   const r=M.rig(v.timeline.entities[own],v.xy,v.motion,v.contact,own,v.action,true,true,1.65*1.42),sk=S.retargetArms(structuredClone(r),v.timeline.entities[own],own,v);
   assert(z.carryPalm&&rigid.carryPalm&&packed.carryPalm);prove(z.carryPalm,v,sk,w,h,cam,1.65*1.42,1.12*1.18);prove(rigid.carryPalm,v,r,w,h,cam,1.65*1.42,1.12*1.18);prove(packed.carryPalm,v,r,w,h,cam,1.65*1.42,1.12*1.18);stats.weighted++;stats.rigid++;stats.packed++;
  }else{assert.equal(z.carryPalm,null);assert.equal(rigid.carryPalm,null);assert.equal(packed.carryPalm,undefined);stats.cleared++;}
  // A frame buffer reused for a no-possession view must discard the palm.
  const empty={...v,action:{...v.action,owner:-1}};assert.equal(R.buildInto(C,empty,M,w,h,cam,project,S,Team).carryPalm,null);
 }
}
assert.equal(stats.frames,35);assert.equal(stats.weighted,30);assert.equal(stats.rigid,30);assert.equal(stats.packed,30);assert.equal(stats.cleared,5);
console.log({...stats,comparison:compareBaseline?'independent baseline':'repeatability; set BASELINE_ROOT for previous release parity'});
