'use strict';
// Local WebGL sprite batch: one atlas, one vertex buffer, one draw call per player layer.
// The 2D field and annotation layer remain separate. No external runtime dependency.
(function(scope){
 function rgba(s){
  if(typeof s!=='string'||s[0]!=='#')return [1,1,1,1];
  let h=s.slice(1);if(h.length===3||h.length===4)h=h.split('').map(x=>x+x).join('');
  if(h.length===6)h+='ff';if(h.length!==8)return [1,1,1,1];
  return [0,2,4,6].map(i=>parseInt(h.slice(i,i+2),16)/255);
 }
 function transformPoint(m,x,y){return [m[0]*x+m[2]*y+m[4],m[1]*x+m[3]*y+m[5]];}
 function multiply(a,b){return [a[0]*b[0]+a[2]*b[1],a[1]*b[0]+a[3]*b[1],a[0]*b[2]+a[2]*b[3],a[1]*b[2]+a[3]*b[3],a[0]*b[4]+a[2]*b[5]+a[4],a[1]*b[4]+a[3]*b[5]+a[5]];}
 function createSpriteBatch(canvas,doc){
  const gl=canvas.getContext('webgl',{alpha:true,antialias:false,premultipliedAlpha:true,preserveDrawingBuffer:false});if(!gl)return null;
  const compile=(type,src)=>{let s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;};
  const program=gl.createProgram(),vs=compile(gl.VERTEX_SHADER,'attribute vec2 aPos;attribute vec2 aUV;attribute vec4 aColor;uniform vec2 uSize;varying vec2 vUV;varying vec4 vColor;void main(){gl_Position=vec4(aPos.x/uSize.x*2.0-1.0,1.0-aPos.y/uSize.y*2.0,0.0,1.0);vUV=aUV;vColor=aColor;}'),fs=compile(gl.FRAGMENT_SHADER,'precision mediump float;uniform sampler2D uAtlas;varying vec2 vUV;varying vec4 vColor;void main(){vec4 c=texture2D(uAtlas,vUV)*vColor;gl_FragColor=vec4(c.rgb*c.a,c.a);}');
  gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));gl.deleteShader(vs);gl.deleteShader(fs);
  const atlasSize=1024,cell=128,texture=gl.createTexture(),buffer=gl.createBuffer(),slots=new WeakMap();
  gl.bindTexture(gl.TEXTURE_2D,texture);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,atlasSize,atlasSize,0,gl.RGBA,gl.UNSIGNED_BYTE,null);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
  let next=0,vertices=new Float32Array(8*6*2048),used=0,quads=0,lost=false,width=420,height=378;
  function imageSlot(img){
   let existing=slots.get(img);if(existing)return existing;
   if(next>=64||img.width>cell-4||img.height>cell-4)throw Error('Sprite atlas capacity');
   let x=(next%8)*cell+2,y=Math.floor(next/8)*cell+2;next++;
   gl.bindTexture(gl.TEXTURE_2D,texture);gl.texSubImage2D(gl.TEXTURE_2D,0,x,y,gl.RGBA,gl.UNSIGNED_BYTE,img);
   const slot=[(x+.5)/atlasSize,(y+.5)/atlasSize,(x+img.width-.5)/atlasSize,(y+img.height-.5)/atlasSize];slots.set(img,slot);return slot;
  }
  const stamp=(size,draw)=>{let c=doc.createElement('canvas');c.width=c.height=size;draw(c.getContext('2d'));return imageSlot(c);};
  const white=stamp(4,c=>{c.fillStyle='#fff';c.fillRect(0,0,4,4);}),disk=stamp(64,c=>{c.fillStyle='#fff';c.beginPath();c.arc(32,32,30,0,Math.PI*2);c.fill();});
  let m=[1,0,0,1,0,0],stack=[],shape=null,pen=null;
  const ctx={fillStyle:'#fff',strokeStyle:'#fff',lineWidth:1,lineCap:'butt',
   save(){stack.push([m.slice(),this.fillStyle,this.strokeStyle,this.lineWidth,this.lineCap]);},
   restore(){let s=stack.pop();if(s){[m,this.fillStyle,this.strokeStyle,this.lineWidth,this.lineCap]=s;}},
   translate(x,y){m=multiply(m,[1,0,0,1,x,y]);},scale(x,y){m=multiply(m,[x,0,0,y,0,0]);},
   rotate(a){let c=Math.cos(a),s=Math.sin(a);m=multiply(m,[c,s,-s,c,0,0]);},
   beginPath(){shape=null;pen=null;},
   ellipse(x,y,rx,ry){shape={kind:'ellipse',x,y,rx,ry};},
   arc(x,y,r){this.ellipse(x,y,r,r);},
   moveTo(x,y){pen=[x,y];},
   lineTo(x,y){if(pen)shape={kind:'line',a:pen,b:[x,y]};pen=[x,y];},
   fill(){if(shape?.kind==='ellipse'){let {x,y,rx,ry}=shape;quad(x-rx,y-ry,rx*2,ry*2,disk,rgba(this.fillStyle));}},
   stroke(){if(shape?.kind!=='line')return;let [x,y]=shape.a,[u,v]=shape.b,dx=u-x,dy=v-y,len=Math.hypot(dx,dy),r=this.lineWidth/2,col=rgba(this.strokeStyle);if(!len)return;
    this.save();this.translate(x,y);this.rotate(Math.atan2(dy,dx));quad(0,-r,len,2*r,white,col);this.restore();if(this.lineCap==='round'){quad(x-r,y-r,2*r,2*r,disk,col);quad(u-r,v-r,2*r,2*r,disk,col);}},
   fillRect(x,y,w,h){quad(x,y,w,h,white,rgba(this.fillStyle));},
   drawImage(img,x,y,w,h){quad(x,y,w,h,imageSlot(img),[1,1,1,1]);}
  };
  function quad(x,y,w,h,uv,col){
   if(used+48>vertices.length)throw Error('Sprite batch capacity');
   const a=transformPoint(m,x,y),b=transformPoint(m,x+w,y),c=transformPoint(m,x+w,y+h),d=transformPoint(m,x,y+h),[u,v,U,V]=uv;
   for(const [p,tx,ty] of [[a,u,v],[b,U,v],[c,U,V],[a,u,v],[c,U,V],[d,u,V]]){vertices[used++]=p[0];vertices[used++]=p[1];vertices[used++]=tx;vertices[used++]=ty;for(let i=0;i<4;i++)vertices[used++]=col[i];}quads++;
  }
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();lost=true;});canvas.addEventListener('webglcontextrestored',()=>{lost=true;}); // recreate via page reload; game falls back immediately
  const attr=(name,size,offset)=>{let loc=gl.getAttribLocation(program,name);if(loc<0)throw Error('Missing sprite attribute '+name);gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,size,gl.FLOAT,false,32,offset);};
  return {ctx,get available(){return !lost&&!gl.isContextLost();},begin(w,h,W,H){
    if(lost||gl.isContextLost())return false;if(canvas.width!==w)canvas.width=w;if(canvas.height!==h)canvas.height=h;width=W;height=H;used=quads=0;m=[1,0,0,1,0,0];stack=[];ctx.fillStyle=ctx.strokeStyle='#fff';ctx.lineWidth=1;ctx.lineCap='butt';return true;
   },flush(){
    if(lost||gl.isContextLost())return false;gl.viewport(0,0,canvas.width,canvas.height);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.useProgram(program);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);gl.uniform1i(gl.getUniformLocation(program,'uAtlas'),0);gl.uniform2f(gl.getUniformLocation(program,'uSize'),width,height);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,vertices.subarray(0,used),gl.STREAM_DRAW);attr('aPos',2,0);attr('aUV',2,8);attr('aColor',4,16);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.drawArrays(gl.TRIANGLES,0,used/8);return !gl.isContextLost();
   },get stats(){return {quads,drawCalls:quads?1:0,atlasEntries:next};}};
 }
 if(typeof module!=='undefined')module.exports={createSpriteBatch,rgba,transformPoint,multiply};else scope.PGSpriteBatch={createSpriteBatch};
})(typeof window!=='undefined'?window:globalThis);
