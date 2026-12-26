'use strict';
(function(scope){
 // Full-team field-view weighted-skinning milestone. Three original role
 // groups share one GPU affine bone-palette texture. No world-state mutations.
 const actorCount=22,boneCount=15,textureWidth=3,textureHeight=actorCount*boneCount,instanceStride=6;
 const variants=[['qb','detail'],['skill','low'],['line','low']];
 const variantFor=(e,i)=>i===0&&e.role==='QB'?0:e.role==='OL'||e.role==='RUSH'?2:1;
 const roleAssets=skin=>model=>variants.map(([v,l])=>skin.asset(model,v,l));
 function createFrame(skin,model){
  const assets=roleAssets(skin)(model),bindFrames=assets.map(a=>a.bindBones.map(b=>({origin:b[0],...skin.basis(b[0],b[1])})));
  return {matrixTexture:new Float32Array(textureWidth*textureHeight*4),streams:variants.map(()=>new Float32Array(actorCount*instanceStride)),counts:new Uint8Array(variants.length),assets,bindFrames,actors:new Int8Array(actorCount).fill(-1)};
 }
 function beginFrame(frame){frame.matrixTexture.fill(0);frame.counts.fill(0);frame.actors.fill(-1);return frame;}
 // Write targetBasis * lengthRatio * inverseBindBasis directly into the
 // affine texture. Cache the bind axes and avoid constructing 22 matrices,
 // temporary vec3 arrays and transposition per display frame.
 function writeBone(tex,k,A,fx,fy,fz,tx,ty,tz,plane=null,cal=null,stableArmX=null){
  const dx=tx-fx,dy=ty-fy,dz=tz-fz,length=Math.hypot(dx,dy,dz)||1e-5,inv=1/length;
  const yx=dx*inv,yy=dy*inv,yz=dz*inv,rx=Math.abs(yx)>.86?0:1,rz=1-rx,dot=rx*yx+rz*yz;
  let xx=rx-yx*dot,xy=-yy*dot,xz=rz-yz*dot;
  if(plane){[xx,xy,xz]=stableArmX(plane,cal,yx,yy,yz,A);}else{const xi=1/(Math.hypot(xx,xy,xz)||1);xx*=xi;xy*=xi;xz*=xi;}
  const zx=xy*yz-xz*yy,zy=xz*yx-xx*yz,zz=xx*yy-xy*yx,ratio=length/A.length;
  const ax=A.x,ay=A.y,az=A.z,o=A.origin;
  for(let row=0;row<3;row++){
   const u=row===0?xx:row===1?xy:xz,v=row===0?yx:row===1?yy:yz,w=row===0?zx:row===1?zy:zz,dst=k+row*4;
   tex[dst]=u*ax[0]+v*(ay[0]*ratio)+w*az[0];
   tex[dst+1]=u*ax[1]+v*(ay[1]*ratio)+w*az[1];
   tex[dst+2]=u*ax[2]+v*(ay[2]*ratio)+w*az[2];
   tex[dst+3]=(row===0?fx:row===1?fy:fz)-(tex[dst]*o[0]+tex[dst+1]*o[1]+tex[dst+2]*o[2]);
  }
 }
 function append(frame,skin,e,i,r,x,z){
  if(!Number.isInteger(i)||i<0||i>=actorCount||frame.actors[i]!==-1)throw Error('Team skin actor budget');
  const group=variantFor(e,i),count=frame.counts[group],base=i*boneCount,A=frame.bindFrames[group],tex=frame.matrixTexture,k=base*12;
  if(count>=actorCount)throw Error('Team skin group budget');
  const p=r.pelvis,s=r.torso,h=r.head;
  writeBone(tex,k,A[0],p[0],p[1],p[2],p[0],p[1]+.16,p[2]);
  writeBone(tex,k+12,A[1],p[0],p[1],p[2],s[0],s[1],s[2]);
  writeBone(tex,k+24,A[2],h[0],h[1]-.142,h[2],h[0],h[1]+.198,h[2]);
  for(let j=0;j<2;j++){
   const l=r.limbs[j],b=3+j*6,dst=k+b*12,hip=l.hip,kn=l.knee,ft=l.foot,sh=l.shoulder,el=l.elbow,ha=l.hand;
   const wx=el[0]+(ha[0]-el[0])*.74,wy=el[1]+(ha[1]-el[1])*.74,wz=el[2]+(ha[2]-el[2])*.74;
   const plane=skin.armPlane(l,j===0?-1:1),cal=frame.assets[group].armCalibration;
   writeBone(tex,dst,A[b],hip[0],hip[1],hip[2],kn[0],kn[1],kn[2]);
   writeBone(tex,dst+12,A[b+1],kn[0],kn[1],kn[2],ft[0],ft[1],ft[2]);
   writeBone(tex,dst+24,A[b+2],ft[0],ft[1]-.024,ft[2]-.060,ft[0],ft[1]-.024,ft[2]+.110);
   writeBone(tex,dst+36,A[b+3],sh[0],sh[1],sh[2],el[0],el[1],el[2],plane,cal[b+3],skin.stableArmX);
   writeBone(tex,dst+48,A[b+4],el[0],el[1],el[2],wx,wy,wz,plane,cal[b+4],skin.stableArmX);
   writeBone(tex,dst+60,A[b+5],wx,wy,wz,ha[0],ha[1],ha[2],plane,cal[b+5],skin.stableArmX);
  }
  const stream=frame.streams[group],j=count*instanceStride;
  stream[j]=x;stream[j+1]=z;stream[j+2]=Math.sin(r.angle);stream[j+3]=Math.cos(r.angle);stream[j+4]=base;
  // Keep the existing six-float instance stream; an exact binary fractional
  // part carries the listed jersey number plus one. Unknown stays zero.
  const mark=Number.isInteger(e.jerseyNumber)&&e.jerseyNumber>=0&&e.jerseyNumber<=99?e.jerseyNumber+1:0;
  // Four bounded visual-only build bins from listed height/weight index.
  // Unknown actors retain stock mesh. Role family changes only the bin cutoffs.
  const build=mark?buildCode(e.listedBuildIndex,group):0;
  stream[j+5]=(e.team==='defense'?1:0)+mark/256+build/4096;
  frame.counts[group]++;frame.actors[i]=group;
  return group;
 }
 function buildCode(index,group){
  if(!Number.isInteger(index)||index<150||index>500)return 0;
  const thresholds=group===2?[330,350,370]:[260,280,300];
  return index<thresholds[0]?4:index<thresholds[1]?3:index<thresholds[2]?2:1;
 }
 // Uniform and CPU witness share the exact existing bind waist/yoke anchors.
 function buildBounds(a){return [a.bind.pelvis[1],a.bind.torso[1]-(a.variant==="line"?.062:.026),a.bind.torso[2],0];}
 function readAffine(texture,actor,bone,p,w=1){
  const start=(actor*boneCount+bone)*textureWidth*4;
  return [0,1,2].map(row=>{const k=start+row*4;return texture[k]*p[0]+texture[k+1]*p[1]+texture[k+2]*p[2]+texture[k+3]*w;});
 }
 // Original block jersey-font atlas. One tiny immutable texture; no new
 // vertices, bone matrices, texture upload per frame or draw calls.
 const digits=[
  ['01110','11011','11011','11011','11011','11011','01110'],
  ['01100','11100','01100','01100','01100','01100','11110'],
  ['01110','11011','00011','00110','01100','11000','11111'],
  ['11110','00011','00011','01110','00011','00011','11110'],
  ['11011','11011','11011','11111','00011','00011','00011'],
  ['11111','11000','11000','11110','00011','00011','11110'],
  ['01110','11000','11000','11110','11011','11011','01110'],
  ['11111','00011','00110','01100','01100','11000','11000'],
  ['01110','11011','11011','01110','11011','11011','01110'],
  ['01110','11011','11011','01111','00011','00011','01110']
 ];
 function jerseyAtlas(){
  // Six texels per glyph plus one blank trailing column; seven rows.
  const pixels=new Uint8Array(60*7*4);
  for(let n=0;n<digits.length;n++)for(let y=0;y<7;y++)for(let x=0;x<5;x++)if(digits[n][y][x]==='1'){
   const k=(y*60+n*6+x)*4;pixels[k]=pixels[k+1]=pixels[k+2]=255;pixels[k+3]=255;
  }
  return pixels;
 }
 const buildVS=skin=>`
 attribute vec3 aPosition;attribute vec3 aNormal;attribute float aMaterial;attribute vec4 aSkin;
 attribute vec4 iAnchor;attribute vec2 iMeta;
 uniform highp sampler2D uBoneTexture;uniform vec2 uSize;uniform vec2 uDepth;uniform vec2 uCamera;uniform vec3 uColors[10];uniform vec4 uJersey;uniform vec4 uBuild;varying vec3 vColor;varying vec4 vJersey;
 ${skin.materialsGLSL}
 vec3 color(float slot,float team){int i=int(team+.25)*5;return uniformMaterial(slot,uColors[i],uColors[i+1],uColors[i+2],uColors[i+3],uColors[i+4]);}
 void joint(float bone,vec3 bodyPos,vec3 bodyNormal,out vec3 p,out vec3 n){
 float t=(iMeta.x+bone+.5)/330.0;
 vec4 r0=texture2D(uBoneTexture,vec2(1.0/6.0,t)),r1=texture2D(uBoneTexture,vec2(.5,t)),r2=texture2D(uBoneTexture,vec2(5.0/6.0,t));
 vec4 v=vec4(bodyPos,1.0),norm=vec4(bodyNormal,0.0);
 p=vec3(dot(r0,v),dot(r1,v),dot(r2,v));n=vec3(dot(r0,norm),dot(r1,norm),dot(r2,norm));
 }
 void main(){
 float selectionCode=fract(iMeta.y)*256.0,mark=floor(selectionCode),build=floor(fract(selectionCode)*16.0+.5);
 vec3 bodyPos=aPosition,bodyNormal=aNormal;
 // Only waist-to-chest jersey rings with pelvis/torso weights. The
 // closed waist, yoke, arm/leg/helmet, joints and numeral UV are fixed.
 // Smooth inward taper never enlarges occupied visual footprint.
 if(build>1.0&&aSkin.x<=1.0&&aSkin.y<=1.0&&aPosition.y>uBuild.x&&aPosition.y<uBuild.y){
  float span=uBuild.y-uBuild.x,q=(aPosition.y-uBuild.x)/span;
  float envelope=16.0*q*q*(1.0-q)*(1.0-q);
  float deriv=32.0*q*(1.0-q)*(1.0-2.0*q)/span;
  float thin=(build-1.0)*.0733333333,sx=1.0-thin*envelope,sz=1.0-thin*.72*envelope;
  float dz=aPosition.z-uBuild.z*q;
  bodyPos.x=aPosition.x*sx;
  bodyPos.z=uBuild.z*q+dz*sz;
  float dxdY=-thin*deriv*aPosition.x,dzdY=-thin*.72*deriv*dz+(1.0-sz)*uBuild.z/span;
  bodyNormal=vec3(aNormal.x/sx,aNormal.y-aNormal.x*dxdY/sx-aNormal.z*dzdY/sz,aNormal.z/sz);
 }
 vec3 p,n,p2,n2;joint(aSkin.x,bodyPos,bodyNormal,p,n);
 if(aSkin.w>.001&&abs(aSkin.x-aSkin.y)>.1){joint(aSkin.y,bodyPos,bodyNormal,p2,n2);p=p*aSkin.z+p2*aSkin.w;n=n*aSkin.z+n2*aSkin.w;}
 float sn=iAnchor.z,cs=iAnchor.w,h=1.65*1.42;
 vec3 world=vec3(iAnchor.x+(cs*p.x+sn*p.z)*h,p.y,iAnchor.y+(-sn*p.x+cs*p.z)*h);
 n=normalize(vec3(cs*n.x+sn*n.z,n.y,-sn*n.x+cs*n.z));
 float u=(uCamera.x-world.z)/uCamera.y,den=1.0-.32*clamp(u,-.5,1.15),k=.70/den,v=.68*u/den;
 vec2 screen=vec2(uSize.x*.5+world.x*((uSize.x-4.0)/(160.0/3.0))*(.83+.17*v),uSize.y*v-world.y*(uSize.x/(160.0/3.0))*(.52+k*.95)*(1.12*1.18));
 float d=max(1.0,world.z-(uCamera.x-uCamera.y)+24.0-.5*world.y);
 vec2 ndc=vec2(screen.x/uSize.x*2.0-1.0,1.0-screen.y/uSize.y*2.0);gl_Position=vec4(ndc*d,uDepth.x*d+uDepth.y,d);
 float team=floor(iMeta.y);
 vColor=finishMaterial(aMaterial,color(aMaterial,team),n);
 // Canonical bind-space surface coordinates follow the same skinning.
 // The front and back are readable from their respective viewer side;
 // neither sleeve nor pants nor pads receive a numeral.
 float front=aPosition.z>uJersey.w? -1.0:1.0;
 float mask=aMaterial<.5?smoothstep(.40,.72,abs(aNormal.z)):0.0;
 float lightInk=dot(color(0.0,team),vec3(.2126,.7152,.0722))>.50?-1.0:1.0;
 vJersey=vec4(.5+front*aPosition.x/(2.0*uJersey.x),(aPosition.y-uJersey.y)/uJersey.z,mask*lightInk,mark);
 }`;
 const FS=`precision mediump float;varying vec3 vColor;varying vec4 vJersey;uniform sampler2D uJerseyAtlas;
 void main(){
  vec3 c=vColor;
  if(vJersey.w>=1.0&&abs(vJersey.z)>.5&&vJersey.x>=0.0&&vJersey.x<=1.0&&vJersey.y>=0.0&&vJersey.y<=1.0){
   float number=floor(vJersey.w+.5)-1.0,cell=vJersey.x*12.0;
   if(number<10.0)cell-=3.0;
   if(cell>=0.0&&cell< (number<10.0?6.0:12.0)){
    float digit=number<10.0?number:(cell<6.0?floor(number/10.0):mod(number,10.0));
    float glyph=mod(cell,6.0);
    if(glyph<5.0){
     vec2 uv=vec2((digit*6.0+glyph)/60.0,clamp(1.0-vJersey.y,.0,.99999));
     float coverage=texture2D(uJerseyAtlas,uv).a*smoothstep(.5,.8,abs(vJersey.z));
     vec3 ink=vJersey.z>0.0?vec3(.91,.93,.95):vec3(.045,.060,.078);
     c=mix(c,ink,coverage*.96);
    }
   }
  }
  gl_FragColor=vec4(c,1.0);
 }`;

 function createDrawer(gl,skin,model){
  const native2=typeof gl.drawElementsInstanced==='function'&&typeof gl.bindBufferBase==='function';
  if(native2){try{const drawer=createDrawerPath(gl,skin,model,true);if(drawer)return drawer;}catch{}
   // Some mobile implementations may reject the UBO shader or block size.
   // Retain the full weighted team using native WebGL2 float texture fetch.
   if(gl.isContextLost())return null;for(let n=0;n<8;n++)if(gl.getError()===gl.NO_ERROR)break;
  }
  return createDrawerPath(gl,skin,model,false);
 }
 function createDrawerPath(gl,skin,model,gl2){
  const native2=typeof gl.drawElementsInstanced==='function',ext=native2?{drawElementsInstancedANGLE:(...args)=>gl.drawElementsInstanced(...args),vertexAttribDivisorANGLE:(...args)=>gl.vertexAttribDivisor(...args)}:gl.getExtension('ANGLE_instanced_arrays');
  const bytes=textureWidth*textureHeight*4*4;
  if(!ext||(!gl2&&(!native2&&!gl.getExtension('OES_texture_float')||gl.getParameter(gl.MAX_VERTEX_TEXTURE_IMAGE_UNITS)<1||gl.getParameter(gl.MAX_TEXTURE_SIZE)<textureHeight))||gl2&&gl.getParameter(gl.MAX_UNIFORM_BLOCK_SIZE)<bytes||gl.getParameter(gl.MAX_VERTEX_ATTRIBS)<6)return null;
  const compile=(type,src)=>{const sh=gl.createShader(type);gl.shaderSource(sh,src);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS)){gl.deleteShader(sh);throw Error('Team skin shader compile failed');}return sh;};
  const vertex=gl2?'#version 300 es\n'+buildVS(skin).replace(/\battribute\b/g,'in').replace(/\bvarying\b/g,'out').replace('uniform highp sampler2D uBoneTexture;','layout(std140) uniform BonePalette { vec4 uBoneRows[990]; };').replace('float t=(iMeta.x+bone+.5)/330.0;','int row=int(iMeta.x+bone+.5)*3;').replace('vec4 r0=texture2D(uBoneTexture,vec2(1.0/6.0,t)),r1=texture2D(uBoneTexture,vec2(.5,t)),r2=texture2D(uBoneTexture,vec2(5.0/6.0,t));','vec4 r0=uBoneRows[row],r1=uBoneRows[row+1],r2=uBoneRows[row+2];'):buildVS(skin);
  const fragment=gl2?'#version 300 es\n'+FS.replace(/\bvarying\b/g,'in').replace('in vec3 vColor;','in vec3 vColor;out vec4 outColor;').replace(/\btexture2D\b/g,'texture').replace('gl_FragColor','outColor'):FS;
  const vs=compile(gl.VERTEX_SHADER,vertex),fs=compile(gl.FRAGMENT_SHADER,fragment),program=gl.createProgram();gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);gl.deleteShader(vs);gl.deleteShader(fs);if(!gl.getProgramParameter(program,gl.LINK_STATUS)){gl.deleteProgram(program);return null;}
  const loc=['aPosition','aNormal','aMaterial','aSkin','iAnchor','iMeta'].map(n=>gl.getAttribLocation(program,n));if(loc.some(n=>n<0)){gl.deleteProgram(program);return null;}
  const u=['uBoneTexture','uSize','uDepth','uCamera','uColors[0]','uJersey','uJerseyAtlas','uBuild'].map(n=>gl.getUniformLocation(program,n));if(u.slice(gl2?1:0).some(n=>!n)){gl.deleteProgram(program);return null;}
  const assets=roleAssets(skin)(model),buffers=assets.map(a=>{
   const vb=gl.createBuffer(),ib=gl.createBuffer(),instance=gl.createBuffer();
   gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,a.vertices,gl.STATIC_DRAW);
   gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,a.indices,gl.STATIC_DRAW);return {vb,ib,instance};
  });
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,null);
  let tex=null,ubo=null;
  if(gl2){
   const block=gl.getUniformBlockIndex(program,'BonePalette');
   if(block===gl.INVALID_INDEX||gl.getActiveUniformBlockParameter(program,block,gl.UNIFORM_BLOCK_DATA_SIZE)!==bytes){for(const b of buffers){gl.deleteBuffer(b.vb);gl.deleteBuffer(b.ib);gl.deleteBuffer(b.instance);}gl.deleteProgram(program);return null;}
   ubo=gl.createBuffer();if(!ubo){for(const b of buffers){gl.deleteBuffer(b.vb);gl.deleteBuffer(b.ib);gl.deleteBuffer(b.instance);}gl.deleteProgram(program);return null;}gl.bindBuffer(gl.UNIFORM_BUFFER,ubo);gl.bufferData(gl.UNIFORM_BUFFER,bytes,gl.DYNAMIC_DRAW);gl.uniformBlockBinding(program,block,0);gl.bindBufferBase(gl.UNIFORM_BUFFER,0,ubo);gl.bindBuffer(gl.UNIFORM_BUFFER,null);
  }else{
   tex=gl.createTexture();gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,tex);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
   gl.texImage2D(gl.TEXTURE_2D,0,native2?gl.RGBA32F:gl.RGBA,textureWidth,textureHeight,0,gl.RGBA,gl.FLOAT,null);gl.activeTexture(gl.TEXTURE0);
  }
  const atlas=gl.createTexture();if(atlas){gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,atlas);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,60,7,0,gl.RGBA,gl.UNSIGNED_BYTE,jerseyAtlas());gl.activeTexture(gl.TEXTURE0);}
  if(!atlas||gl.getError()!==gl.NO_ERROR){if(atlas)gl.deleteTexture(atlas);for(const b of buffers){gl.deleteBuffer(b.vb);gl.deleteBuffer(b.ib);gl.deleteBuffer(b.instance);}if(tex)gl.deleteTexture(tex);if(ubo)gl.deleteBuffer(ubo);gl.deleteProgram(program);return null;}
  const staticBytes=assets.reduce((s,a)=>s+a.vertices.byteLength+a.indices.byteLength,0);
  const attr=(i,size,stride,offset,divisor)=>{gl.enableVertexAttribArray(loc[i]);gl.vertexAttribPointer(loc[i],size,gl.FLOAT,false,stride,offset);ext.vertexAttribDivisorANGLE(loc[i],divisor);};
  return {assets,draw(frame,cam,colors){
   let draws=0,triangles=0,instanceBytes=0;
   gl.useProgram(program);gl.uniform1i(u[6],2);gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,atlas);if(!gl2)gl.uniform1i(u[0],1);gl.uniform2f(u[1],cam.width,cam.height);gl.uniform2f(u[2],(160+cam.near)/(160-cam.near),-320*cam.near/(160-cam.near));gl.uniform2f(u[3],cam.top,cam.depth);gl.uniform3fv(u[4],new Float32Array(colors.flat()));
   if(gl2){gl.bindBuffer(gl.UNIFORM_BUFFER,ubo);gl.bufferSubData(gl.UNIFORM_BUFFER,0,frame.matrixTexture);gl.bindBufferBase(gl.UNIFORM_BUFFER,0,ubo);gl.bindBuffer(gl.UNIFORM_BUFFER,null);}else{gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,tex);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,textureWidth,textureHeight,gl.RGBA,gl.FLOAT,frame.matrixTexture);}
   // Current connected low-LOD assets use two-sided geometry; do not hide a
   // bent/joined limb until the full winding contract is validated.
   gl.disable(gl.CULL_FACE);
   try{
    for(let k=0;k<assets.length;k++){
     const count=frame.counts[k];if(!count)continue;
     const a=assets[k],b=buffers[k],stream=frame.streams[k].subarray(0,count*instanceStride);
     gl.uniform4f(u[5],k===2?.225:.185,k===2?.914:.965,.245,k===2?.055:0);
     gl.uniform4fv(u[7],buildBounds(a));
     gl.bindBuffer(gl.ARRAY_BUFFER,b.vb);attr(0,3,skin.stride*4,0,0);attr(1,3,skin.stride*4,12,0);attr(2,1,skin.stride*4,24,0);attr(3,4,skin.stride*4,28,0);
     gl.bindBuffer(gl.ARRAY_BUFFER,b.instance);gl.bufferData(gl.ARRAY_BUFFER,stream,gl.STREAM_DRAW);attr(4,4,instanceStride*4,0,1);attr(5,2,instanceStride*4,16,1);
     gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,b.ib);ext.drawElementsInstancedANGLE(gl.TRIANGLES,a.indices.length,gl.UNSIGNED_SHORT,0,count);
     draws++;triangles+=count*a.indices.length/3;instanceBytes+=stream.byteLength;
    }
   }finally{for(let i=4;i<6;i++)ext.vertexAttribDivisorANGLE(loc[i],0);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,null);gl.activeTexture(gl.TEXTURE0);}
   return {draws,triangles,instanceBytes,textureBytes:frame.matrixTexture.byteLength,uniformPalette:gl2,nativeWebGL2:native2,staticBytes,roleCounts:Array.from(frame.counts),actors:frame.counts.reduce((s,c)=>s+c,0)};
  }};
 }
 const api={variants,variantFor,createFrame,beginFrame,append,readAffine,createDrawer,textureWidth,textureHeight,boneCount,instanceStride,buildCode,buildBounds,buildVS,FS,jerseyAtlas};if(typeof module!=='undefined')module.exports=api;else scope.PGEngine2SkinnedTeam=api;
})(typeof window!=='undefined'?window:globalThis);
