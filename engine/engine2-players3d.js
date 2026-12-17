'use strict';
(function(scope){
 const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
 const meshPalettes={
  qb:[[233,178,65],[248,227,155],[50,57,70],[52,65,84],[242,209,178]],
  offense:[[221,232,239],[229,239,252],[76,119,144],[62,96,120],[224,173,138]],
  defense:[[194,51,65],[112,28,51],[248,178,183],[76,32,49],[185,126,102]]
 };
 const sphereRings=Array.from({length:5},(_,i)=>{
  const a=Math.PI*i/4;
  return Array.from({length:8},(_,j)=>{
   const b=Math.PI*j/4;
   return [Math.sin(a)*Math.sin(b),-Math.cos(a),Math.sin(a)*Math.cos(b)];
  });
 });
 // All lengths are presentation units in yards. No coordinate is written back into the timeline.
 function rig(entity,positions,locomotion,contact,index){
  const j=index*2,k=index*8,kind=contact?.kind[index]||0,partner=contact?.partner[index]??-1;
  const weight=clamp(contact?.weight[index]||0,0,1),braced=kind===1||kind===4?weight:0,down=kind===6?weight:0,stagger=kind===3?weight:0;
  const hx=locomotion?.[k]??0,hz=locomotion?.[k+1]??0;
  let angle=Math.hypot(hx,hz)>.01?Math.atan2(hx,hz):entity.team==='offense'?0:Math.PI;
  if(partner>=0&&partner!==index){
   const dx=positions[2*partner]-positions[j],dz=positions[2*partner+1]-positions[j+1];
   if(Math.hypot(dx,dz)>1e-5){
    const want=Math.atan2(dx,dz)+(down||stagger?Math.PI:0);
    angle+=Math.atan2(Math.sin(want-angle),Math.cos(want-angle))*weight;
   }
  }
  const plant=clamp(Math.max(locomotion?.[k+6]||0,kind===2?weight:0,braced*.8),0,1);
  const stride=clamp(locomotion?.[k+7]||0,0,1)*(1-.88*Math.max(braced,down,stagger));
  const gait=(locomotion?.[k+5]||0)*2*Math.PI/2.2,swing=Math.sin(gait)*stride;
  const lineman=entity.id?.startsWith('OL')||entity.id?.startsWith('RUSH')||entity.role==='OL'||entity.role==='RUSH';
  const width=lineman?1.22:1,base=.89-.14*plant-.24*braced-.64*down-.10*stagger+Math.abs(Math.cos(gait))*stride*.045;
  const lean=braced*.27+down*.62-stagger*.22+stride*.11;
  const shoulderY=base+.44*(1-down*.73),headY=shoulderY+.24*(1-down*.68);
  const pelvis=[0,base,0],torso=[0,shoulderY,lean],head=[stagger*.08,headY,lean+.035];
  const limbs=[-1,1].map(side=>{
   const phase=side*swing,stance=side*(.107+plant*.047)*width;
   return {
    hip:[side*.10*width,base,0],knee:[stance,.11+(base-.11)*.47,phase*.24+.075+braced*.14+down*.18],
    foot:[stance,.065+Math.max(0,phase)*.115,phase*.44-.04+down*.21],
    shoulder:[side*.225*width,shoulderY-.025,lean],
    elbow:[side*(.258*width+down*.10),shoulderY-.17+braced*.12,lean-phase*.13+braced*.17],
    hand:[side*(.220*width+down*.18),Math.max(.12,shoulderY-.31+braced*.30),lean-phase*.23+braced*.31]
   };
  });
  return {angle,plant,stride,braced,down,stagger,width,pelvis,torso,head,limbs};
 }
 function buildFaces(timeline,positions,locomotion,contact,width,height,camera,project){
  const faces=[],silhouettes=[];
  const pixel=(x,y,z)=>{
   const p=project(x,z,width,height,camera);
   return {x:p.x,y:p.y-y*(width/(160/3))*(.52+p.scale*.95)*1.25,depth:Math.max(1,camera.top-z+24-.5*y)};
  };
  const add=(points,material)=>{
   const a=points[0],b=points[1],c=points[2],ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2];
   const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,area=Math.hypot(nx,ny,nz);
   if(area<.000001)return;
   const verts=points.map(v=>pixel(...v));
   if(verts.every(p=>p.x<0)||verts.every(p=>p.x>width)||verts.every(p=>p.y<0)||verts.every(p=>p.y>height))return;
   const s=.72+.28*clamp((nx*-.35+ny*.82+nz*-.44)/area,0,1);
   const rgb=material.map(n=>Math.round(n*s));
   faces.push({points:verts,color:'rgb('+rgb.join(',')+')',depth:verts.reduce((n,p)=>n+p.depth,0)/verts.length});
  };
  for(const [i,e] of timeline.entities.entries()){
   const x=positions[2*i],z=positions[2*i+1];
   if(z>camera.top+4||z<camera.top-camera.depth-4)continue;
   const ground=project(x,z,width,height,camera);
   if(ground.x< -24||ground.x>width+24||ground.y< -24||ground.y>height+24)continue;
   const a=rig(e,positions,locomotion,contact,i),sn=Math.sin(a.angle),cs=Math.cos(a.angle),p=meshPalettes[e.id==='QB'?'qb':e.team]||meshPalettes.offense;
   const toWorld=([u,y,v])=>[x+(cs*u+sn*v)*1.44,y,z+(-sn*u+cs*v)*1.44];
   const face=(pts,mat)=>add(pts.map(toWorld),mat);
   // Tapered rectangular equipment/limbs. Four fast faces plus end caps.
   function segment(from,to,w0,d0,w1,d1,mat){
    let d=to.map((v,k)=>v-from[k]),len=Math.hypot(...d);if(len<1e-5)return;d=d.map(v=>v/len);
    const ref=Math.abs(d[0])>.86?[0,0,1]:[1,0,0],dot=d.reduce((s,v,k)=>s+v*ref[k],0);
    let h=ref.map((v,k)=>v-d[k]*dot);const hl=Math.hypot(...h);h=h.map(v=>v/hl);
    const n=[h[1]*d[2]-h[2]*d[1],h[2]*d[0]-h[0]*d[2],h[0]*d[1]-h[1]*d[0]];
    const ring=(p,w,d)=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([s,t])=>p.map((v,j)=>v+s*h[j]*w+t*n[j]*d));
    const l=ring(from,w0,d0),r=ring(to,w1,d1);
    face(l,mat);face(r.slice().reverse(),mat);
    for(let j=0;j<4;j++){const k=(j+1)%4;face([l[k],l[j],r[j],r[k]],mat);}
   }
   function helmet(){
    const sphere=sphereRings.map(r=>r.map(([x,y,z])=>[a.head[0]+x*.147,a.head[1]+y*.165,a.head[2]+z*.157]));
    for(let r=0;r<4;r++)for(let j=0;j<8;j++){
     const k=(j+1)%8,l=sphere[r],u=sphere[r+1];
     const v=r===0?[l[j],u[k],u[j]]:r===3?[l[j],l[k],u[j]]:[l[j],l[k],u[k],u[j]];
     face(v,j===3||j===7?p[2]:p[1]);
    }
    for(const y of [-.07,-.107]){
     const [x,h,z]=a.head;
     segment([x-.104,h+y,z+.127],[x+.104,h+y,z+.127],.015,.011,.015,.011,p[3]);
    }
   }
   segment([0,a.pelvis[1]-.094,0],a.pelvis,.166*a.width,.124,.177*a.width,.13,p[3]);
   segment(a.pelvis,a.torso,.154*a.width,.10,.247*a.width,.145,p[0]);
   segment([0,a.torso[1]-.10,a.torso[2]-.035],a.torso,.26*a.width,.138,.235*a.width,.136,p[0]);
   for(const l of a.limbs){
    segment(l.hip,l.knee,.082*a.width,.076,.068,.067,p[3]);
    segment(l.knee,l.foot,.067,.063,.048,.047,p[2]);
    segment([l.foot[0],.059+(l.foot[1]-.065),l.foot[2]-.063],[l.foot[0],.059+(l.foot[1]-.065),l.foot[2]+.095],.052,.036,.048,.030,p[3]);
    segment(l.shoulder,l.elbow,.086*a.width,.083,.056,.053,p[0]);
    segment(l.elbow,l.hand,.053,.043,.040,.034,p[4]);
   }
   helmet();
   silhouettes.push(ground);
  }
  // Canvas approximates the GPU Z-buffer with stable far-to-near face ordering.
  faces.sort((a,b)=>b.depth-a.depth);
  return {faces,silhouettes};
 }
 function paintFaces(ctx,faces){
  for(const f of faces){
   ctx.fillStyle=f.color;ctx.beginPath();ctx.moveTo(f.points[0].x,f.points[0].y);
   for(let j=1;j<f.points.length;j++)ctx.lineTo(f.points[j].x,f.points[j].y);
   ctx.closePath();ctx.fill();
  }
 }
 const api={rig,buildFaces,paintFaces};
 if(typeof module!=='undefined')module.exports=api;else scope.PGEngine2Players3D=api;
})(typeof window!=='undefined'?window:globalThis);
