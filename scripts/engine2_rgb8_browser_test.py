from pathlib import Path
import os,sys
from playwright.sync_api import sync_playwright
source=(Path(__file__).resolve().parents[1]/'engine/helmet-gpu.js').read_text()
test="""() => {
 const make=packed=>{
  const cv=document.createElement('canvas'),gl=cv.getContext('webgl',{depth:true,alpha:true,antialias:false,preserveDrawingBuffer:true});
  const seen=[],upload=[];const original=gl.vertexAttribPointer,bufferData=gl.bufferData;
  gl.vertexAttribPointer=function(...args){seen.push(args.slice(1));return original.apply(this,args)};
  gl.bufferData=function(...args){upload.push(args[1].byteLength);return bufferData.apply(this,args)};
  const mesh=PGHelmetGPU.createHelmetBatch(cv,gl,packed);mesh.begin(128,128,{width:128,height:128,near:1});
  gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);const faces=[];
  for(let i=0;i<256;i++){
   const x=(i%16)*8,y=Math.floor(i/16)*8,d=3+i/25;
   faces.push({color:(i<<16)|((255-i)<<8)|((i*151)%256),points:[{x,y,depth:d},{x:x+8,y,depth:d},{x:x+8,y:y+8,depth:d},{x,y:y+8,depth:d}]});
  }
  if(!mesh.submit(faces)||!mesh.flush())throw Error('mesh failed');
  const bytes=new Uint8Array(cv.width*cv.height*4);gl.readPixels(0,0,cv.width,cv.height,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
  return {seen,upload,bytes};
 };
 const a=make(false),b=make(true);let max=0,n=0;
 a.bytes.forEach((v,i)=>{const d=Math.abs(v-b.bytes[i]);if(d)n++;max=Math.max(max,d)});
 return {n,max,a:a.seen,b:b.seen,oldBytes:a.upload[0],packedBytes:b.upload[0],opaque:a.bytes.filter((n,i)=>i%4===3&&n===255).length};
}"""
with sync_playwright() as pw:
 engine=sys.argv[1]
 b=pw.webkit.launch() if engine=='webkit' else pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 p=b.new_page()
 p.add_script_tag(content=source)
 r=p.evaluate(test);print(engine,r)
 assert r['n']==0 and r['opaque']==128**2 and r['packedBytes']*3==r['oldBytes']*2,r
 assert r['a'][-1]==[3,5126,False,24,12] and r['b'][-1]==[3,5121,True,16,12],r
 b.close()
