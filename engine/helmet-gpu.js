'use strict';
// One depth-tested batch for the helmet player layer. Canvas field and HUD stay separate.
(function(scope){
 const VS='attribute vec3 aPosition;attribute vec3 aColor;uniform vec2 uSize;uniform vec2 uDepth;varying vec3 vColor;void main(){float d=aPosition.z;vec2 ndc=vec2(aPosition.x/uSize.x*2.0-1.0,1.0-aPosition.y/uSize.y*2.0);gl_Position=vec4(ndc*d,uDepth.x*d+uDepth.y,d);vColor=aColor;}';
 const FS='precision mediump float;varying vec3 vColor;void main(){gl_FragColor=vec4(vColor,1.0);}';
 function faceColor(s){
  if(typeof s!=='string')return null;
  const hex=/^#([0-9a-f]{6})$/i.exec(s);if(hex){const n=parseInt(hex[1],16);return [n>>16&255,n>>8&255,n&255].map(v=>v/255);}
  const rgb=/^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/.exec(s);if(rgb){const c=rgb.slice(1).map(Number);return c.every(v=>v>=0&&v<=255)?c.map(v=>v/255):null;}return null;
 }
 function depthCoefficients(near,far){if(!(Number.isFinite(near)&&Number.isFinite(far)&&near>0&&far>near))throw Error('Invalid depth range');return [(far+near)/(far-near),-2*far*near/(far-near)];}
 function createTriangleWriter(maxVertices=65536){
  if(!Number.isInteger(maxVertices)||maxVertices<3||maxVertices>262144)throw Error('Invalid vertex budget');
  const vertices=new Float32Array(maxVertices*6);let used=0;
  const put=(v,r,g,b,near)=>{vertices[used++]=v.x;vertices[used++]=v.y;vertices[used++]=Math.max(near,v.depth);vertices[used++]=r;vertices[used++]=g;vertices[used++]=b;};
  return {reset(){used=0;},append(faces,near,far){
   const checkpoint=used,fail=()=>{used=checkpoint;return false;};
   for(const f of faces){
    const p=f.points,n=p?.length,packed=f.color;
    if(!Array.isArray(p)||n<3||n>12||used+(n-2)*18>vertices.length)return fail();
    let r,g,b;
    if(Number.isInteger(packed)&&packed>=0&&packed<=0xffffff){r=(packed>>16)/255;g=(packed>>8&255)/255;b=(packed&255)/255;}
    else{const c=faceColor(packed);if(!c)return fail();[r,g,b]=c;}
    for(const v of p)if(!Number.isFinite(v?.x)||!Number.isFinite(v.y)||!Number.isFinite(v.depth)||v.depth<near-1e-6||v.depth>far)return fail();
    for(let j=1;j<n-1;j++){put(p[0],r,g,b,near);put(p[j],r,g,b,near);put(p[j+1],r,g,b,near);}
   }
   return true;
  },get count(){return used/6;},data(){return vertices.subarray(0,used);}};
 }
 function createIndexedWriter(maxVertices=65536){
  if(!Number.isInteger(maxVertices)||maxVertices<3||maxVertices>65536)throw Error('Invalid vertex budget');
  const vertices=new Float32Array(maxVertices*6),elements=new Uint16Array(maxVertices);let used=0,drawCount=0;
  const put=(v,r,g,b,near)=>{vertices[used++]=v.x;vertices[used++]=v.y;vertices[used++]=Math.max(near,v.depth);vertices[used++]=r;vertices[used++]=g;vertices[used++]=b;};
  return {reset(){used=drawCount=0;},append(faces,near,far){
   const checkpoint=used,checkpointDraw=drawCount,fail=()=>{used=checkpoint;drawCount=checkpointDraw;return false;};
   for(const f of faces){
    const p=f.points,n=p?.length,packed=f.color;
    if(!Array.isArray(p)||n<3||n>12||drawCount+(n-2)*3>maxVertices)return fail();
    let r,g,b;
    if(Number.isInteger(packed)&&packed>=0&&packed<=0xffffff){r=(packed>>16)/255;g=(packed>>8&255)/255;b=(packed&255)/255;}
    else{const c=faceColor(packed);if(!c)return fail();[r,g,b]=c;}
    for(const v of p)if(!Number.isFinite(v?.x)||!Number.isFinite(v.y)||!Number.isFinite(v.depth)||v.depth<near-1e-6||v.depth>far)return fail();
    const base=used/6;
    for(const v of p)put(v,r,g,b,near);
    for(let j=1;j<n-1;j++){elements[drawCount++]=base;elements[drawCount++]=base+j;elements[drawCount++]=base+j+1;}

   }
   return true;
  },get count(){return drawCount;},data(){return vertices.subarray(0,used);},indices(){return elements.subarray(0,drawCount);}};
 }
 // Indexed position/byte-color stream. Normalized unsigned byte attributes
 // reconstruct exactly the byte palette already present in the float writer.
 function createPackedIndexedWriter(maxVertices=65536){
  if(!Number.isInteger(maxVertices)||maxVertices<3||maxVertices>65536)throw Error('Invalid vertex budget');
  const backing=new ArrayBuffer(maxVertices*16),vertices=new Float32Array(backing),bytes=new Uint8Array(backing),words=new Uint32Array(backing),elements=new Uint16Array(maxVertices);
  const littleEndian=new Uint8Array(Uint32Array.of(1).buffer)[0]===1;
  let used=0,drawCount=0;
  return {reset(){used=drawCount=0;},append(faces,near,far){
   const checkpoint=used,checkpointDraw=drawCount,fail=()=>{used=checkpoint;drawCount=checkpointDraw;return false;};
   for(const f of faces){
    const p=f.points,n=p?.length,packed=f.color;
    if(!Array.isArray(p)||n<3||n>12||drawCount+(n-2)*3>maxVertices||used+n>maxVertices)return fail();
    let r,g,b;
    if(Number.isInteger(packed)&&packed>=0&&packed<=0xffffff){r=packed>>16;g=packed>>8&255;b=packed&255;}
    else{const c=faceColor(packed);if(!c)return fail();[r,g,b]=c.map(v=>Math.round(v*255));}
    for(const v of p)if(!Number.isFinite(v?.x)||!Number.isFinite(v.y)||!Number.isFinite(v.depth)||v.depth<near-1e-6||v.depth>far)return fail();
    const base=used,colorWord=littleEndian?(r|g<<8|b<<16|0xff000000)>>>0:(r<<24|g<<16|b<<8|255)>>>0;
    for(const v of p){
     const k=used*4;vertices[k]=v.x;vertices[k+1]=v.y;vertices[k+2]=Math.max(near,v.depth);
     words[k+3]=colorWord;used++;
    }
    for(let j=1;j<n-1;j++){elements[drawCount++]=base;elements[drawCount++]=base+j;elements[drawCount++]=base+j+1;}
   }
   return true;
  },get count(){return drawCount;},data(){return bytes.subarray(0,used*16);},indices(){return elements.subarray(0,drawCount);}};
 }
 function createHelmetBatch(canvas,sharedGL=null,indexedMesh=false,packedColor=false){
  const gl=sharedGL||canvas.getContext('webgl',{alpha:true,depth:true,antialias:true,premultipliedAlpha:true,preserveDrawingBuffer:true});if(!gl)return null;
  if(!gl.getContextAttributes()?.depth)return null;
  const compile=(type,src)=>{const shader=gl.createShader(type);gl.shaderSource(shader,src);gl.compileShader(shader);if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));return shader;};
  const vs=compile(gl.VERTEX_SHADER,VS),fs=compile(gl.FRAGMENT_SHADER,FS),program=gl.createProgram();gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);gl.deleteShader(vs);gl.deleteShader(fs);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  const pos=gl.getAttribLocation(program,'aPosition'),color=gl.getAttribLocation(program,'aColor'),size=gl.getUniformLocation(program,'uSize'),range=gl.getUniformLocation(program,'uDepth'),buffer=gl.createBuffer();if(pos<0||color<0||!size||!range||!buffer)throw Error('Helmet shader bindings unavailable');
  const indexed=!!sharedGL&&indexedMesh===true,indexBuffer=indexed?gl.createBuffer():null;
  if(indexed&&!indexBuffer)throw Error('Helmet index buffer unavailable');
  const packed=indexed&&packedColor===true,writer=packed?createPackedIndexedWriter():indexed?createIndexedWriter():createTriangleWriter();let lost=false,w=0,h=0,near=.65,far=160,draws=0;
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();lost=true;});
  // Do not reuse invalid resources after a restored context; the caller falls back to Canvas.
  return {get available(){return !lost&&!gl.isContextLost();},begin(pixelW,pixelH,camera){
    if(!this.available||!Number.isInteger(pixelW)||!Number.isInteger(pixelH)||pixelW<1||pixelH<1||pixelW>4096||pixelH>4096||pixelW*pixelH>10000000||!camera||!(camera.width>0&&camera.height>0&&camera.near>0&&camera.near<far))return false;
    if(canvas.width!==pixelW)canvas.width=pixelW;if(canvas.height!==pixelH)canvas.height=pixelH;w=camera.width;h=camera.height;near=camera.near;writer.reset();draws=0;return true;
   },submit(faces){return this.available&&writer.append(faces,near,far);},flush(){
    if(!this.available)return false;gl.viewport(0,0,canvas.width,canvas.height);gl.clearColor(0,0,0,0);gl.clearDepth(1);gl.depthMask(true);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.disable(gl.BLEND);gl.disable(gl.CULL_FACE);gl.clear(gl.DEPTH_BUFFER_BIT|(sharedGL?0:gl.COLOR_BUFFER_BIT));
    if(writer.count){gl.useProgram(program);gl.uniform2f(size,w,h);gl.uniform2f(range,...depthCoefficients(near,far));gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,writer.data(),gl.STREAM_DRAW);gl.enableVertexAttribArray(pos);gl.vertexAttribPointer(pos,3,gl.FLOAT,false,packed?16:24,0);gl.enableVertexAttribArray(color);gl.vertexAttribPointer(color,3,packed?gl.UNSIGNED_BYTE:gl.FLOAT,packed,packed?16:24,12);if(indexBuffer){
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,indexBuffer);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,writer.indices(),gl.STREAM_DRAW);
      gl.drawElements(gl.TRIANGLES,writer.count,gl.UNSIGNED_SHORT,0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,null);
     }else gl.drawArrays(gl.TRIANGLES,0,writer.count);draws=1;}if(sharedGL)gl.disable(gl.DEPTH_TEST);return !gl.isContextLost()&&gl.getError()===gl.NO_ERROR;
   },get stats(){return {vertices:writer.count,triangles:writer.count/3,drawCalls:draws,packedColor:packed,vertexBytes:writer.data().byteLength,indexBytes:indexed?writer.indices().byteLength:0};}};
 }
 if(typeof module!=='undefined')module.exports={createHelmetBatch,createTriangleWriter,createIndexedWriter,createPackedIndexedWriter,depthCoefficients,faceColor,VS,FS};else scope.PGHelmetGPU={createHelmetBatch};
})(typeof window!=='undefined'?window:globalThis);
