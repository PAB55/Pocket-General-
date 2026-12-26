'use strict';
(function(scope){
 // GPU-resident geometry milestone: static reusable equipment meshes, per-player
 // articulated segment transforms. Presentation only; world anchors remain the
 // production rig's exact coordinates. WebGL1 instancing is feature-detected.

 const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 const stride=20,limit=512,far=160;
 const normal=(x,y,z)=>{let l=Math.hypot(x,y,z)||1;return [x/l,y/l,z/l]};
 function makeMesh(profiles,material,helmet=false){
  const sides=material<0?6:8,ring=Array.from({length:sides},(_,i)=>[Math.sin(i*2*Math.PI/sides),Math.cos(i*2*Math.PI/sides)]);
  const v=[],put=(p,n,m)=>v.push(...p,...n,m),quad=(p,n,m)=>{for(const j of [0,1,2,0,2,3])put(p[j],n[j],m)};
  const vertices=profiles.map(([y,x,z,offset=0])=>ring.map(([u,w])=>[u*x,y,w*z+offset]));
  const normals=profiles.map(([y,x,z],i)=>ring.map(([u,w])=>normal(u,helmet?(y-.45)*1.8:i===0?-.28:i===profiles.length-1?.35:0,w)));
  for(let r=0;r<profiles.length-1;r++)for(let j=0;j<ring.length;j++){
   const k=(j+1)%ring.length,a=vertices[r],b=vertices[r+1],n=normals[r],q=normals[r+1];
   let slot=material;
   if(helmet){const face=j===0||j===sides-1;slot=face&&r<2?(r===0?4:6):(j===sides/2-1||j===sides/2?2:1);}
   else if(material===0&&r===2&&(j===1||j===6))slot=2; // shoulder pad trim

   quad([a[j],a[k],b[k],b[j]],[n[j],n[k],q[k],q[j]],slot);
  }
  const cap=(k,up)=>{const a=vertices[k],n=[0,up?1:-1,0];for(let j=1;j<a.length-1;j++){put(a[0],n,material);put(a[up?j:j+1],n,material);put(a[up?j+1:j],n,material);}};
  cap(0,false);cap(profiles.length-1,true);
  // Static helmet cage, rounded cheek supports, and dark front visor. These
  // triangles are uploaded once and are never rebuilt on the CPU during play.
  if(helmet){
   const front=(x0,x1,y0,y1,z,slot)=>{const n=[0,0,1];quad([[x0,y0,z],[x1,y0,z],[x1,y1,z],[x0,y1,z]],[n,n,n,n],slot);};
   front(-.70,.70,.14,.21,1.10,5);
   front(-.70,.70,.30,.37,1.12,5);
   for(const side of [-1,1]){
    const x=side*.70,n=[side,0,0];const p=[[x,.14,.64],[x,.14,1.10],[x,.47,1.10],[x,.47,.64]];quad(side<0?p:p.slice().reverse(),[n,n,n,n],5);
   }
   front(-.61,.61,.45,.59,1.035,6);
  }
  return new Float32Array(v);
 }
 const meshes=[
  makeMesh([[0,1,1],[1,1,1]],-1),
  makeMesh([[0,.52,.68],[.57,.80,.88],[.78,1,1],[1,.39,.62]],0),
  makeMesh([[0,.67,.67],[.18,.96,.94],[.49,1,1],[.78,.80,.80],[1,.02,.02]],1,true)
 ];
 // Reuse static vertex records through GPU index buffers, including
 // shared smooth normals/material slots, instead of re-transforming every
 // triangle corner for every articulated instance.
 const indexedMeshes=meshes.map(src=>{
  const unique=[],indices=[],seen=new Map();
  for(let i=0;i<src.length;i+=7){
   const v=src.subarray(i,i+7),key=Array.from(v).join(',');
   let j=seen.get(key);if(j===undefined){j=unique.length/7;seen.set(key,j);unique.push(...v);}indices.push(j);
  }
  return {vertices:new Float32Array(unique),indices:new Uint16Array(indices)};
 });
 const staticBytes=indexedMeshes.reduce((a,m)=>a+m.vertices.byteLength+m.indices.byteLength,0);
 function createFrame(){
  return {streams:meshes.map(()=>new Float32Array(limit*stride)),counts:new Uint16Array(meshes.length),silhouettes:[],team:[]};
 }
 function projectCarryPalm(ball,x,z,cs,sn,h,width,height,camera,project){
  const [bx,by,bz]=ball,wx=x+(cs*bx+sn*bz)*h,wz=z+(-sn*bx+cs*bz)*h,hand=project(wx,wz,width,height,camera);
  return {rootX:x,rootZ:z,x:hand.x,y:hand.y-by*(width/(160/3))*(.52+hand.scale*.95)*(1.12*1.18),worldX:wx,worldZ:wz,worldY:by,vertical:1.12*1.18};
 }
 function buildInto(frame,data,model,width,height,camera,project,skin=null,teamSkin=null){
  frame.counts.fill(0);frame.silhouettes.length=0;frame.team.length=0;frame.skin=null;frame.teamSkin=null;frame.carryPalm=null;
  if(teamSkin&&skin){frame.teamPose??=teamSkin.createFrame(skin,model);frame.teamSkin=teamSkin.beginFrame(frame.teamPose);}
  const {timeline,xy,motion,contact,action}=data;
  // Team colors are per draw uniforms, not repeated for every vertex or actor.
  for(let j=0;j<2;j++){
   const e=timeline.entities.find(e=>(e.team==='defense')===!!j);
   if(!e?.palette)return null;
   frame.team.push(...e.palette.map(c=>c.map(v=>v/255)));
  }
  for(let i=0;i<timeline.entities.length;i++){
   const e=timeline.entities[i],x=xy[2*i],z=xy[2*i+1];
   if(z>camera.top+4||z<camera.top-camera.depth-4)continue;
   const p=project(x,z,width,height,camera);
   if(p.x< -24||p.x>width+24||p.y< -24||p.y>height+24)continue;
   const h=1.65*1.42,r=model.rig(e,xy,motion,contact,i,action,true,true,h),sn=Math.sin(r.angle),cs=Math.cos(r.angle),team=e.team==='defense'?1:0;
   // Only the opt-in QB replaces a rigid actor. All other characters, player
   // hit targets, ball/field and authoritative ground anchors remain shared.
   if(skin&&!teamSkin&&i===0&&e.role==='QB'){
    frame.skinPose??=skin.makePose();frame.skin=skin.fillPose(frame.skinPose,skin.asset(model),skin.retargetArms(r,e),x,z);
    frame.skin.actor=i;frame.silhouettes.push(p);continue;
   }
   // A settled lineman occupies a compact two-point stance rather than
   // standing upright like a field marker. Ease out as the causal stride rises;
   // feet stay at the same rig positions, explicit tackles remain untouched.
   if(e.role==='OL'||e.role==='RUSH'){
    const bent=.16*(1-r.stride)*(1-r.braced)*(1-r.down)*(1-r.stagger),reach=bent;
    r.pelvis[1]-=bent;r.torso[1]-=bent*.90;r.torso[2]+=reach*.7;r.head[1]-=bent*.90;r.head[2]+=reach*.85;
    for(const l of r.limbs){l.hip[1]-=bent;l.knee[1]-=bent*.4;l.knee[2]+=reach*.65;l.shoulder[1]-=bent*.9;l.shoulder[2]+=reach*.7;l.elbow[1]-=bent*.65;l.elbow[2]+=reach;l.hand[1]-=bent*.30;l.hand[2]+=reach*1.25;}
   }

   if(frame.teamSkin){
    const pose=skin.retargetArms(r,e,i,data);teamSkin.append(frame.teamSkin,skin,e,i,pose,x,z);
    // The exact rendered right-hand ball anchor, transformed by the same
    // horizontal and vertical factors as the resident weighted shader.
    // Presentation only; no football or world-state changes.
    if(action?.showBall===false&&i===action.owner&&i>0&&pose.ballPoint?.every(Number.isFinite))frame.carryPalm=projectCarryPalm(pose.ballPoint,x,z,cs,sn,h,width,height,camera,project);
    frame.silhouettes.push(p);continue;
   }
   if(action?.showBall===false&&i===action.owner&&i>0&&r.ballPoint?.every(Number.isFinite))frame.carryPalm=projectCarryPalm(r.ballPoint,x,z,cs,sn,h,width,height,camera,project);
   const stream=(group,from,to,w0,d0,w1,d1,slot)=>{
    const count=frame.counts[group];if(count>=limit)throw Error('Resident mesh instance budget exceeded');
    let dx=to[0]-from[0],dy=to[1]-from[1],dz=to[2]-from[2],len=Math.hypot(dx,dy,dz);if(len<1e-5)return;
    const ux=dx/len,uy=dy/len,uz=dz/len,rx=Math.abs(ux)>.86?0:1,rz=1-rx,dot=ux*rx+uz*rz;
    const [ax,ay,az]=normal(rx-ux*dot,-uy*dot,rz-uz*dot),bx=ay*uz-az*uy,by=az*ux-ax*uz,bz=ax*uy-ay*ux;
    const a=frame.streams[group],j=count*stride;
    // World-space origin with material slot and team, three rotated/scaled
    // joint axes, start/end radii. Static topology/normal attributes stay GPU-resident.
    a[j]=x+(cs*from[0]+sn*from[2])*h;a[j+1]=from[1];a[j+2]=z+(-sn*from[0]+cs*from[2])*h;a[j+3]=team*16+slot;
    const axx=(cs*ax+sn*az)*h,axz=(-sn*ax+cs*az)*h,ayx=(cs*dx+sn*dz)*h,ayz=(-sn*dx+cs*dz)*h,azx=(cs*bx+sn*bz)*h,azz=(-sn*bx+cs*bz)*h;
    const light=(x,y,z)=>(-.35*x+.82*y-.44*z)/(Math.hypot(x,y,z)||1);
    a[j+4]=axx;a[j+5]=ay;a[j+6]=axz;a[j+7]=light(axx,ay,axz);
    a[j+8]=ayx;a[j+9]=dy;a[j+10]=ayz;a[j+11]=light(ayx,dy,ayz);
    a[j+12]=azx;a[j+13]=by;a[j+14]=azz;a[j+15]=light(azx,by,azz);
    a[j+16]=w0;a[j+17]=d0;a[j+18]=w1;a[j+19]=d1;
    frame.counts[group]++;
   };
   const pel=r.pelvis[1],shoulder=r.torso[1],lean=r.torso[2],w=r.width;
   stream(0,[0,pel-.10,0],r.pelvis,.163*w,.111,.168*w,.12,3);
   stream(1,r.pelvis,[0,shoulder+.06,lean],.27*w,.147,.27*w,.147,0);
   stream(2,[r.head[0],r.head[1]-.142,r.head[2]],[r.head[0],r.head[1]+.198,r.head[2]],.177,.191,.177,.191,1);
   for(const l of r.limbs){
    stream(0,l.hip,l.knee,.097*w,.085,.069*w,.07,3);
    stream(0,l.knee,l.foot,.069,.073,.045,.043,2);
    stream(0,[l.foot[0],l.foot[1]-.025,l.foot[2]-.063],[l.foot[0],l.foot[1]-.025,l.foot[2]+.105],.055,.035,.049,.03,6);
    stream(0,l.shoulder,l.elbow,.095*w,.085,.054,.05,0);
    const wrist=[l.elbow[0]+.79*(l.hand[0]-l.elbow[0]),l.elbow[1]+.79*(l.hand[1]-l.elbow[1]),l.elbow[2]+.79*(l.hand[2]-l.elbow[2])];
    stream(0,l.elbow,wrist,.053,.046,.039,.034,4);
    stream(0,wrist,l.hand,.045,.035,.049,.036,6);
   }
   frame.silhouettes.push(p);
  }
  return frame;
 }
 const VS=`
 attribute vec3 aPosition; attribute vec3 aNormal; attribute float aSurface;
 attribute vec4 iOrigin; attribute vec4 iX; attribute vec4 iY; attribute vec4 iZ; attribute vec4 iRadii;
 uniform vec2 uSize;uniform vec2 uDepth;uniform vec2 uCamera;uniform vec3 uColors[10];varying vec3 vColor;varying vec3 vTrim;varying float vBand;
 vec3 color(float slot,float team){
 if(slot>5.5)return vec3(.075,.10,.13);
 if(slot>4.5)return vec3(.26,.29,.32);
 int index=int(slot+.25)+int(team+.25)*5;return uColors[index];
 }
 void main(){
 vec2 radius=mix(iRadii.xy,iRadii.zw,aPosition.y);
 vec3 world=iOrigin.xyz+iX.xyz*(aPosition.x*radius.x)+iY.xyz*aPosition.y+iZ.xyz*(aPosition.z*radius.y);
 float u=(uCamera.x-world.z)/uCamera.y;float den=1.0-.32*clamp(u,-.5,1.15),k=.70/den,v=.68*u/den;
 vec2 screen=vec2(uSize.x*.5+world.x*((uSize.x-4.0)/(160.0/3.0))*(.83+.17*v),uSize.y*v-world.y*(uSize.x/(160.0/3.0))*(.52+k*.95)*(1.12*1.18));
 float d=max(1.0,world.z-(uCamera.x-uCamera.y)+24.0-.5*world.y);vec2 ndc=vec2(screen.x/uSize.x*2.0-1.0,1.0-screen.y/uSize.y*2.0);gl_Position=vec4(ndc*d,uDepth.x*d+uDepth.y,d);
 float light=clamp(dot(aNormal,vec3(iX.w,iY.w,iZ.w)),0.0,1.0);
 float base=mod(iOrigin.w,16.0);float slot=aSurface<0.0?base:aSurface;float team=floor(iOrigin.w/16.0);
 float l2=light*light,l4=l2*l2;float shine=(slot>.5&&slot<1.5?.14:0.0)*l4*l2*light;
 vColor=clamp(color(slot,team)*(.67+.33*light)+shine,0.0,1.0);
 vTrim=color(2.0,team)*(.67+.33*light);vBand=aSurface<0.0&&(base<.5||(base>2.5&&base<3.5))?aPosition.y:-1.0;
 }`;
 const FS='precision mediump float;varying vec3 vColor;varying vec3 vTrim;varying float vBand;void main(){float stripe=step(.18,vBand)*step(vBand,.30);gl_FragColor=vec4(mix(vColor,vTrim,stripe),1.0);}';
 function createResidentBatch(canvas,gl,cull=false,skin=null,model=null,teamSkin=null){
  const ext=typeof gl.drawElementsInstanced==='function'?{drawElementsInstancedANGLE:(...args)=>gl.drawElementsInstanced(...args),vertexAttribDivisorANGLE:(...args)=>gl.vertexAttribDivisor(...args)}:gl.getExtension('ANGLE_instanced_arrays');
  if(!ext||gl.getParameter(gl.MAX_VERTEX_ATTRIBS)<8||!gl.getContextAttributes()?.depth)return null;
  const compile=(type,src)=>{const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){gl.deleteShader(s);throw Error('Resident mesh shader compile failed');}return s;};
  const vs=compile(gl.VERTEX_SHADER,VS),fs=compile(gl.FRAGMENT_SHADER,FS),prog=gl.createProgram();gl.attachShader(prog,vs);gl.attachShader(prog,fs);gl.linkProgram(prog);gl.deleteShader(vs);gl.deleteShader(fs);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))return null;
  const loc=['aPosition','aNormal','aSurface','iOrigin','iX','iY','iZ','iRadii'].map(n=>gl.getAttribLocation(prog,n));
  if(loc.some(n=>n<0))return null;
  const u=['uSize','uDepth','uCamera','uColors[0]'].map(n=>gl.getUniformLocation(prog,n));
  const buffers=indexedMeshes.map(data=>{const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,data.vertices,gl.STATIC_DRAW);const i=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,i);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,data.indices,gl.STATIC_DRAW);return {vertex:b,index:i};});
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,null);
  const instanceBuffers=meshes.map(()=>gl.createBuffer());
  let skinDrawer=null,teamDrawer=null;
  if(teamSkin&&skin&&model){try{teamDrawer=teamSkin.createDrawer(gl,skin,model);}catch{}}
  // A compile/resource/vertex-uniform capability failure falls back to
  // the already available rigid resident batch, without dropping the QB.
  if(!teamDrawer&&skin&&model){try{skinDrawer=skin.createDrawer(gl,model);}catch{}}
  let skinStats=null,teamStats=null;
  let lost=false,frame=null,cam=null,draws=0,bytes=0,triangles=0,checkedWidth=-1,checkedHeight=-1,checkedAnimating=false,checkedStage=null;
  canvas.addEventListener('webglcontextlost',()=>{lost=true;});
  const attr=(i,size,step,offset,divisor)=>{gl.enableVertexAttribArray(loc[i]);gl.vertexAttribPointer(loc[i],size,gl.FLOAT,false,step,offset);ext.vertexAttribDivisorANGLE(loc[i],divisor);};
  return {resident:true,skinnedQB:!!skinDrawer,skinnedTeam:!!teamDrawer,get available(){return !lost&&!gl.isContextLost();},begin(w,h,camera){
   if(!this.available||!camera||![camera.width,camera.height,camera.top,camera.depth,camera.near].every(Number.isFinite)||camera.depth<=0)return false;
   cam=camera;frame=null;draws=bytes=triangles=0;skinStats=null;teamStats=null;return true;
  },submit(next){if(!this.available||!next||next.team.length!==10)return false;frame=next;return true;},flush(animating=false,stage=null){
   if(!this.available||!frame)return false;
   gl.viewport(0,0,canvas.width,canvas.height);gl.clearDepth(1);gl.depthMask(true);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.disable(gl.BLEND);if(cull){gl.enable(gl.CULL_FACE);gl.cullFace(gl.BACK);gl.frontFace(gl.CW);}else gl.disable(gl.CULL_FACE);gl.clear(gl.DEPTH_BUFFER_BIT);
   gl.useProgram(prog);gl.uniform2f(u[0],cam.width,cam.height);gl.uniform2f(u[1],(far+cam.near)/(far-cam.near),-2*far*cam.near/(far-cam.near));gl.uniform2f(u[2],cam.top,cam.depth);gl.uniform3fv(u[3],new Float32Array(frame.team.flat()));
   try{
    for(let k=0;k<meshes.length;k++){
     const count=frame.counts[k];if(!count)continue;
     gl.bindBuffer(gl.ARRAY_BUFFER,buffers[k].vertex);attr(0,3,28,0,0);attr(1,3,28,12,0);attr(2,1,28,24,0);
     gl.bindBuffer(gl.ARRAY_BUFFER,instanceBuffers[k]);const stream=frame.streams[k].subarray(0,count*stride);gl.bufferData(gl.ARRAY_BUFFER,stream,gl.STREAM_DRAW);
     attr(3,4,stride*4,0,1);attr(4,4,stride*4,16,1);attr(5,4,stride*4,32,1);attr(6,4,stride*4,48,1);attr(7,4,stride*4,64,1);
     gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,buffers[k].index);ext.drawElementsInstancedANGLE(gl.TRIANGLES,indexedMeshes[k].indices.length,gl.UNSIGNED_SHORT,0,count);
     bytes+=stream.byteLength;triangles+=count*meshes[k].length/21;draws++;
    }
    if(teamDrawer&&frame.teamSkin){
     for(let i=3;i<8;i++)ext.vertexAttribDivisorANGLE(loc[i],0);
     teamStats=teamDrawer.draw(frame.teamSkin,cam,frame.team);
     triangles+=teamStats.triangles;bytes+=teamStats.instanceBytes;draws+=teamStats.draws;
    }
    if(skinDrawer&&frame.skin){
     for(let i=3;i<8;i++)ext.vertexAttribDivisorANGLE(loc[i],0);
     skinStats=skinDrawer.draw(frame.skin,cam,frame.team);
     triangles+=skinStats.triangles;draws++;
    }
   }finally{for(let i=3;i<8;i++)ext.vertexAttribDivisorANGLE(loc[i],0);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,null);gl.frontFace(gl.CCW);gl.disable(gl.CULL_FACE);gl.disable(gl.DEPTH_TEST);}
   if(!this.available)return false;
   // getError is a synchronous GPU roundtrip. Revalidate every settled
   // frame, active phase entry and resize; otherwise retain the checked
   // configuration independently of the optional presentation fence.
   if(animating&&checkedAnimating&&checkedStage===stage&&checkedWidth===canvas.width&&checkedHeight===canvas.height)return true;
   if(gl.getError()!==gl.NO_ERROR){checkedAnimating=false;checkedStage=null;return false;}
   checkedWidth=canvas.width;checkedHeight=canvas.height;checkedAnimating=animating;checkedStage=stage;
   return true;
  },get stats(){return {resident:true,staticBytes:staticBytes+(skinStats?.staticBytes||0)+(teamStats?.staticBytes||0),vertexBytes:bytes,indexBytes:0,triangles,vertices:triangles*3,drawCalls:draws,...(skinDrawer?{skinnedQB:!!skinStats,skinTriangles:skinStats?.triangles||0,skinUniformBytes:skinStats?.uniformBytes||0}:{} ),...(teamDrawer?{skinnedTeam:!!teamStats,skinActors:teamStats?.actors||0,skinRoleCounts:teamStats?.roleCounts||[],matrixTextureBytes:teamStats?.textureBytes||0,uniformPalette:teamStats?.uniformPalette===true,nativeWebGL2:teamStats?.nativeWebGL2===true}:{} )};}};
 }
 const api={createFrame,buildInto,createResidentBatch,meshes,indexedMeshes,staticBytes,stride,VS,FS};if(typeof module!=='undefined')module.exports=api;else scope.PGEngine2ResidentMesh=api;
})(typeof window!=='undefined'?window:globalThis);
