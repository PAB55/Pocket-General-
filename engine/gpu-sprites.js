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
 // Inverse of the game's All-22 project(): exact world-space yard coordinate at each pixel.
 function fieldWorldAt(x,y,width,height,top,depth){
  const v=y/height,u=v/(.64+.36*v),den=1-.36*u;
  return {x:(x-width/2)*den/(((width-16)/(160/3))*.64),yard:top-depth*u};
 }
 const FIELD_VS='attribute vec2 aPoint;varying vec2 vPoint;void main(){vPoint=aPoint;gl_Position=vec4(aPoint,0.0,1.0);}';
 const FIELD_FS=`
 #ifdef GL_FRAGMENT_PRECISION_HIGH
 precision highp float;
 #else
 precision mediump float;
 #endif
 varying vec2 vPoint;
 uniform vec2 uSize;
 uniform vec4 uField;
 float hash(vec2 p){vec2 q=fract(p*vec2(.1031,.11369));q+=dot(q,q.yx+19.19);return fract(q.x*q.y);}
 float softNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(hash(i),hash(i+vec2(1.0,0.0)),f.x),mix(hash(i+vec2(0.0,1.0)),hash(i+vec2(1.0,1.0)),f.x),f.y);}
 float mark(float d,float w,float aa){return 1.0-smoothstep(w,w+aa,d);}
 void main(){
  float v=(1.0-vPoint.y)*0.5;
  float u=v/(0.64+0.36*v),den=1.0-0.36*u;
  float sx=(uSize.x-16.0)/(160.0/3.0);
  float x=vPoint.x*uSize.x*0.5*den/(sx*0.64),ax=abs(x);
  float yard=uField.x-uField.y*u;
  float px=den/(sx*0.64);
  float py=uField.y*0.64/pow(0.64+0.36*v,2.0)/uSize.y;
  vec3 turf=mix(vec3(.176,.451,.337),vec3(.200,.490,.369),mod(floor(yard/5.0),2.0));
  vec2 ground=vec2(x,yard);float wear=softNoise(ground*vec2(.42,.7))-.5;float blades=hash(floor(ground*vec2(12.0,9.0)))-.5;
  vec2 patchGrid=ground/vec2(4.5,3.0),cellId=floor(patchGrid),cellUV=fract(patchGrid);float seed=hash(cellId);vec2 center=vec2(.5)+vec2(hash(cellId+vec2(1.0,4.0))-.5,hash(cellId+vec2(5.0,2.0))-.5)*.26;
  float patchRadius=length((cellUV-center)/vec2(.30+seed*.13,.26+seed*.12));float patch=1.0-smoothstep(.70,1.03,patchRadius);float inner=1.0-smoothstep(.48,.78,patchRadius);
  turf+=vec3(wear*.038+blades*.018)+vec3(.087,.119,.101)*patch*(.45+.55*seed)+vec3(.016,.023,.019)*inner;turf=mix(turf,turf+vec3(.035,.053,.045),1.0-v);turf*=mix(1.05,.97,v)*(1.0-.09*smoothstep(18.0,27.0,ax));
  vec3 col=mix(vec3(.32,.38,.46),vec3(.15,.21,.29),v);
  if(ax<=26.666667 && yard>=-10.0 && yard<=110.0){
   col=turf;
   if(yard<0.0 || yard>100.0)col=turf*.89;
   float yardMark=abs(yard-floor(yard+.5)),five=abs(yard-5.0*floor(yard/5.0+.5));
   float boundary=mark(abs(ax-26.666667),.85*px,.55*px);
   float endline=max(mark(abs(yard+10.0),.65*py,.4*py),mark(abs(yard-110.0),.65*py,.4*py));
   float paint=max(boundary,endline);
   if(yard>=0.0 && yard<=100.0){
    float goal=max(mark(abs(yard),1.1*py,.4*py),mark(abs(yard-100.0),1.1*py,.4*py));
    float stripe=mark(five,.40*py,.45*py);
    float hashX=min(abs(ax-3.083),abs(ax-26.066667));
    float hashes=mark(yardMark,.30*py,.35*py)*mark(hashX,.40,.35*px);
    paint=max(paint,max(goal,max(stripe,hashes*.72)));
   }
   col=mix(col,vec3(.95,.97,.92),paint*.92);
   col=mix(col,vec3(.51,.80,.96),mark(abs(yard-uField.z),1.05*py,.45*py));
   if(uField.w<=100.0)col=mix(col,vec3(.95,.83,.47),mark(abs(yard-uField.w),1.05*py,.45*py));
  }else if(yard>=-10.0 && yard<=110.0 && ax>26.666667){
   float off=ax-26.666667;
   if(off<4.1){col=vec3(.94,.96,.97);if(off<.34)col=vec3(.65,.73,.78);else if(off<.88)col=vec3(.98,.99,1.0);else if(off<2.35)col=vec3(.85,.90,.93);else if(off<2.94)col=vec3(.98,.99,1.0);else if(off<3.26)col=vec3(.51,.60,.67);else if(off<3.88)col=vec3(.92,.95,.97);else col=vec3(.10,.15,.23);if(mod(yard,5.0)<.07&&off>.88&&off<2.35)col*=.88;}
   else{float tier=floor((off-4.1)/1.85);col=mix(vec3(.18,.22,.29),vec3(.23,.27,.35),mod(tier,2.0));if(fract((off-4.1)/1.85)<.12)col*=.65;vec2 seats=vec2(floor((off-4.1)*2.0),floor(yard*1.6));float seat=hash(seats);vec2 f=fract(vec2((off-4.1)*2.0,yard*1.6));if(f.x>.13&&f.x<.72&&f.y>.10&&f.y<.79)col=mix(col,seat>.64?vec3(.92,.76,.44):vec3(.66,.72,.80),.83);}
  }else{float rear=max(yard-110.0,-10.0-yard),row=rear*1.15;float tier=floor(row);col=mix(vec3(.105,.145,.22),vec3(.19,.24,.32),mod(tier,2.0));vec2 seat=vec2((x+40.0)*1.65,row);vec2 sf=fract(seat);float h=hash(floor(seat));if(sf.x>.18&&sf.x<.72&&sf.y>.18&&sf.y<.70)col=mix(col,h>.77?vec3(.89,.73,.39):vec3(.68,.74,.80),.65);if(fract(row)<.13)col*=.65;if(rear<.42)col=vec3(.77,.82,.84);}
  gl_FragColor=vec4(clamp(col,0.0,1.0),1.0);
 }`;
 function createSpriteBatch(canvas,doc){
  const gl=canvas.getContext('webgl',{alpha:true,antialias:false,premultipliedAlpha:true,preserveDrawingBuffer:false});if(!gl)return null;
  const compile=(type,src)=>{let s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;};
  const program=gl.createProgram(),vs=compile(gl.VERTEX_SHADER,'attribute vec2 aPos;attribute vec2 aUV;attribute vec4 aColor;uniform vec2 uSize;varying vec2 vUV;varying vec4 vColor;void main(){gl_Position=vec4(aPos.x/uSize.x*2.0-1.0,1.0-aPos.y/uSize.y*2.0,0.0,1.0);vUV=aUV;vColor=aColor;}'),fs=compile(gl.FRAGMENT_SHADER,'precision mediump float;uniform sampler2D uAtlas;varying vec2 vUV;varying vec4 vColor;void main(){vec4 c=texture2D(uAtlas,vUV)*vColor;gl_FragColor=vec4(c.rgb*c.a,c.a);}');
  gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));gl.deleteShader(vs);gl.deleteShader(fs);
  const atlasSize=1024,cell=128,texture=gl.createTexture(),buffer=gl.createBuffer();let slots=new WeakMap();
  gl.bindTexture(gl.TEXTURE_2D,texture);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,atlasSize,atlasSize,0,gl.RGBA,gl.UNSIGNED_BYTE,null);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
  let next=0,vertices=new Float32Array(8*6*2048),used=0,quads=0,lost=false,width=420,height=378,field=null,fieldPass=null,fieldFailed=false,fieldDraws=0;
  function prepareField(){
   if(fieldFailed)return false;if(fieldPass)return true;
   try{let p=gl.createProgram(),a=compile(gl.VERTEX_SHADER,FIELD_VS),b=compile(gl.FRAGMENT_SHADER,FIELD_FS);gl.attachShader(p,a);gl.attachShader(p,b);gl.linkProgram(p);gl.deleteShader(a);gl.deleteShader(b);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));let bfr=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,bfr);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);fieldPass={program:p,buffer:bfr,point:gl.getAttribLocation(p,'aPoint'),size:gl.getUniformLocation(p,'uSize'),params:gl.getUniformLocation(p,'uField')};if(fieldPass.point<0)throw Error('Missing field attribute');return true;}catch{fieldFailed=true;fieldPass=null;return false;}
  }
  function drawField(){let p=fieldPass;gl.disable(gl.BLEND);gl.useProgram(p.program);gl.bindBuffer(gl.ARRAY_BUFFER,p.buffer);gl.enableVertexAttribArray(p.point);gl.vertexAttribPointer(p.point,2,gl.FLOAT,false,0,0);gl.uniform2f(p.size,width,height);gl.uniform4f(p.params,field.top,field.depth,field.los,field.first);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);fieldDraws=1;}
  function imageSlot(img){
   let existing=slots.get(img);if(existing)return existing;
   if(next>=64||img.width>cell-4||img.height>cell-4)throw Error('Sprite atlas capacity');
   let x=(next%8)*cell+2,y=Math.floor(next/8)*cell+2;next++;
   gl.bindTexture(gl.TEXTURE_2D,texture);gl.texSubImage2D(gl.TEXTURE_2D,0,x,y,gl.RGBA,gl.UNSIGNED_BYTE,img);
   const slot=[(x+.5)/atlasSize,(y+.5)/atlasSize,(x+img.width-.5)/atlasSize,(y+img.height-.5)/atlasSize];slots.set(img,slot);return slot;
  }
  const stamp=(size,draw)=>{let c=doc.createElement('canvas');c.width=c.height=size;draw(c.getContext('2d'));return imageSlot(c);};
  const white=stamp(4,c=>{c.fillStyle='#fff';c.fillRect(0,0,4,4);}),disk=stamp(64,c=>{c.fillStyle='#fff';c.beginPath();c.arc(32,32,30,0,Math.PI*2);c.fill();});
  const glyphs=new Map();function textSprite(value){let key=String(value);if(!glyphs.has(key)){let c=doc.createElement('canvas');c.width=120;c.height=48;let g=c.getContext('2d');g.font=(key.length>3?'900 ':'italic 900 ')+(key.length>3?15:45)+'px system-ui';g.textAlign='center';g.textBaseline='middle';g.fillStyle=key.length>3?'#d5bc79':'#eaf2e4ef';g.fillText(key,60,24);glyphs.set(key,c);}return glyphs.get(key);}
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
  return {ctx,setField(params){if(!params||![params.top,params.depth,params.los,params.first].every(Number.isFinite)||params.depth<=0||!prepareField())return false;field={...params};return true;},fieldText(value,x,y,w,h){ctx.drawImage(textSprite(value),x-w/2,y-h/2,w,h);},get available(){return !lost&&!gl.isContextLost();},begin(w,h,W,H){
    if(lost||gl.isContextLost())return false;if(next>40){slots=new WeakMap();next=2;}if(canvas.width!==w)canvas.width=w;if(canvas.height!==h)canvas.height=h;width=W;height=H;used=quads=0;field=null;fieldDraws=0;m=[1,0,0,1,0,0];stack=[];ctx.fillStyle=ctx.strokeStyle='#fff';ctx.lineWidth=1;ctx.lineCap='butt';return true;
   },flush(){
    if(lost||gl.isContextLost())return false;gl.viewport(0,0,canvas.width,canvas.height);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);if(field)drawField();gl.useProgram(program);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);gl.uniform1i(gl.getUniformLocation(program,'uAtlas'),0);gl.uniform2f(gl.getUniformLocation(program,'uSize'),width,height);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,vertices.subarray(0,used),gl.STREAM_DRAW);attr('aPos',2,0);attr('aUV',2,8);attr('aColor',4,16);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.drawArrays(gl.TRIANGLES,0,used/8);return !gl.isContextLost();
   },get stats(){return {quads,drawCalls:quads?1:0,fieldDraws,atlasEntries:next};}};
 }
 if(typeof module!=='undefined')module.exports={createSpriteBatch,rgba,transformPoint,multiply,fieldWorldAt};else scope.PGSpriteBatch={createSpriteBatch};
})(typeof window!=='undefined'?window:globalThis);
