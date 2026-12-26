'use strict';
// Independent actual mesh geometry clearance audit. Compare old/candidate with
// the same causal render rig; not an NFL tracking or native performance test.
const path=require('node:path'),assert=require('node:assert/strict'),root=process.argv[2]||path.resolve(__dirname,'..');
const req=n=>require(path.join(root,'engine',n)),T=req('engine2-timeline'),W=req('simulation-worker'),G=req('tactical-locomotion'),F=req('engine2-ground-contacts'),B=req('engine2-live-preview'),M=req('engine2-players3d'),S=req('engine2-skinned-quarterback'),Team=req('engine2-skinned-team');
const h=F.horizontal,assets=Team.createFrame(S,M).assets,pose=S.makePose();
const jobs=[...[-1,0,1].map(i=>[T.demoInput(i,550114+i),{kind:'render-pass-timeline',receiver:1,type:'touch',releaseTick:82}]),...['INSIDE ZONE','OUTSIDE ZONE','POWER','COUNTER'].flatMap(run=>[-1,1].map(direction=>[T.demoRunInput(run,direction,443011),{kind:'render-run-timeline'}]))];
const dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i])),vtx=a=>Array.from({length:a.vertices.length/S.stride},(_,i)=>Array.from(a.vertices.slice(i*S.stride,(i+1)*S.stride)));
const bodyWeight=v=>(v[7]<=1?v[9]:0)+(v[8]<=1?v[10]:0);
const armWeight=v=>([7,8,9,13,14].includes(v[7])?v[9]:0)+([7,8,9,13,14].includes(v[8])?v[10]:0);
const unique=(a,positions)=>{const seen=new Set();return positions.filter(i=>{let k=a[i].map(v=>Math.round(v*1e5)).join(',');if(seen.has(k))return false;seen.add(k);return true;})};
const data=assets.map(a=>{const vertices=vtx(a),tris=[];for(let i=0;i<a.indices.length;i+=3){const t=Array.from(a.indices.slice(i,i+3));if(t.every(j=>bodyWeight(vertices[j])>.85)&&t.some(j=>vertices[j][6]===0||vertices[j][6]===7||vertices[j][6]===8||vertices[j][6]===15))tris.push(t);}
 const arm=unique(vertices,vertices.map((v,i)=>i).filter(i=>armWeight(vertices[i])>.90&&[4,6,10].includes(vertices[i][6]))),shoe=unique(vertices,vertices.map((v,i)=>i).filter(i=>[5,11].includes(vertices[i][7])&&[6,11].includes(vertices[i][6])));
 return {vertices,tris,arm,shoe};});
function insideX(q,triangles,pos){
 const hits=[];for(const [i,j,k] of triangles){const a=pos[i],b=pos[j],c=pos[k],y=q[1],z=q[2];
  if(y<Math.min(a[1],b[1],c[1])||y>Math.max(a[1],b[1],c[1])||z<Math.min(a[2],b[2],c[2])||z>Math.max(a[2],b[2],c[2]))continue;
  const by=b[1]-a[1],bz=b[2]-a[2],cy=c[1]-a[1],cz=c[2]-a[2],det=by*cz-bz*cy;if(Math.abs(det)<1e-10)continue;
  const dy=y-a[1],dz=z-a[2],u=(dy*cz-dz*cy)/det,v=(by*dz-bz*dy)/det;if(u<0||v<0||u+v>1)continue;
  hits.push(a[0]+u*(b[0]-a[0])+v*(c[0]-a[0]));
 }
 if(hits.length<2)return 0;
 const lo=Math.min(...hits),hi=Math.max(...hits);return Math.max(0,Math.min(q[0]-lo,hi-q[0]));
}
const report=assets.map((a,i)=>({role:a.variant,triangles:a.indices.length/3,vertices:data[i].vertices.length,torsoTriangles:data[i].tris.length,armVerts:data[i].arm.length,shoeVerts:data[i].shoe.length,samples:0,shoeMin:Infinity,meshPenetration:[],penetrating:0,actorPoses:0,peak:0,bounds:[]}));
for(const [input,job] of jobs){
 const raw=W.calculateSimulation(input,job),clip=raw.version===3?T.createRunTimeline(raw):T.createPlayTimeline(raw),xy=clip.createPose(),read=t=>{clip.sampleInto(t,xy);return clip.entities.map((e,i)=>({x:xy[2*i],z:xy[2*i+1]}));},roles=clip.entities.map(e=>e.role==='QB'?'qb':e.role==='OL'?'ol':e.role==='RUSH'?'ru':e.role==='COVER'?'cv':'rx'),track=G.createTrack(roles,read,null,true),feet=F.create(roles,read,track);
 for(let k=0;k<=Math.floor(clip.limit*10);k++){
  const t=k/10,points=read(t),m=track(t),f=feet(t),mp=i=>({pace:m[i].pace,run:Math.min(1,m[i].pace/8.5),heading:{x:m[i].x,z:m[i].z},plant:m[i].plant,armGuard:0}),players=points.slice(1).map((p,j)=>({p,d:clip.entities[j+1].team==='defense',l:['OL','RUSH'].includes(clip.entities[j+1].role),i:j,pose:mp(j+1)})),v=B.frame(points[0],mp(0),players,{offense:{},defense:{}},t,null,true,false,m.map((x,i)=>({...x,footLock:f[i]})));
  for(let i=0;i<22;i++){
   const e=v.timeline.entities[i],a=Team.variantFor(e,i),r=M.rig(e,v.xy,v.motion,v.contact,i,v.action,true,true,h);
   if(e.role==='OL'||e.role==='RUSH'){const bent=.16*(1-r.stride)*(1-r.braced)*(1-r.down)*(1-r.stagger),reach=bent;r.pelvis[1]-=bent;r.torso[1]-=bent*.90;r.torso[2]+=reach*.7;r.head[1]-=bent*.90;r.head[2]+=reach*.85;for(const l of r.limbs){l.hip[1]-=bent;l.knee[1]-=bent*.4;l.knee[2]+=reach*.65;l.shoulder[1]-=bent*.9;l.shoulder[2]+=reach*.7;l.elbow[1]-=bent*.65;l.elbow[2]+=reach;l.hand[1]-=bent*.30;l.hand[2]+=reach*1.25;}}
   S.retargetArms(r,e,i,v);S.fillPose(pose,assets[a],r,v.xy[i*2],v.xy[i*2+1]);
   const d=data[a],rr=report[a],verts=d.vertices.map(v=>S.cpuSkin(pose.matrices,v));assert(verts.every(v=>v.every(Number.isFinite)));rr.actorPoses++;
   for(const j of d.shoe)rr.shoeMin=Math.min(rr.shoeMin,verts[j][1]);
   // Restrict to free-arm skill poses, torso middle. Count > .025 rig-unit
   // inward extent, avoiding natural surface touch and near shoulder seam.
   if(e.role==='SKILL'&&r.stride>.35){let max=0;for(const j of d.arm){const q=verts[j];if(q[1]<r.pelvis[1]+.07||q[1]>r.torso[1]-.10)continue;const pen=insideX(q,d.tris,verts);rr.samples++;rr.penetrating+=+(pen>.025);max=Math.max(max,pen);}rr.meshPenetration.push(max);rr.peak=Math.max(rr.peak,max);}
   const widths=[0,1,2].map(j=>{const z=verts.map(v=>v[j]);return Math.max(...z)-Math.min(...z);});rr.bounds.push(widths);
  }
 }
}
const q=(x,p)=>x.slice().sort((a,b)=>a-b)[Math.ceil(x.length*p)-1]??0;
console.log(JSON.stringify(report.map(({meshPenetration,bounds,...r})=>({...r,penetrationRate:r.penetrating/Math.max(1,r.samples),p95MaxInside:q(meshPenetration,.95),boundsP95:[0,1,2].map(i=>q(bounds.map(x=>x[i]),.95))})),null,2));
