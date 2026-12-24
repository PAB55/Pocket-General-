"""Actual WebGL framebuffer equality for production mesh samples, not device FPS."""
import json,os
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 p=b.new_page()
 p.goto('about:blank')
 p.add_script_tag(path=str(root/'engine/helmet-gpu.js'))
 data=json.loads(Path('/tmp/pg-packed-faces.json').read_text())
 rows=p.evaluate("""frames=>{
 const all=[];
 for(const antialias of [true,false]){
  const arms=[false,true].map(packed=>{
   const canvas=document.createElement('canvas'),gl=canvas.getContext('webgl',{alpha:true,depth:true,antialias,premultipliedAlpha:true,preserveDrawingBuffer:true});
   const batch=PGHelmetGPU.createHelmetBatch(canvas,gl,true,packed);
   return {canvas,gl,batch};
  });
  for(const [i,faces] of frames.entries()){
   const results=arms.map(({canvas,gl,batch})=>{
    if(!batch.begin(585,527,{width:390,height:351,near:1}))throw Error('begin '+i);
    gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
    if(!batch.submit(faces)||!batch.flush())throw Error('draw failed '+i);
    const out=new Uint8Array(canvas.width*canvas.height*4);gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,out);
    return {out,stats:batch.stats,antialias:gl.getContextAttributes().antialias};
   });
   let different=0,nonzero=0,max=0;
   for(let j=0;j<results[0].out.length;j++){
    const a=results[0].out[j],b=results[1].out[j];if(a)nonzero++;if(a!==b){different++;max=Math.max(max,Math.abs(a-b));}
   }
   if(!nonzero||different)throw Error(JSON.stringify({antialias,i,nonzero,different,max}));
   all.push({i,antialias:results[0].antialias,nonzero,different,old:results[0].stats,next:results[1].stats});
  }
 }
 return all;
}""",data)
 print(json.dumps({'pixelIdenticalFrames':len(rows),'rows':rows},indent=2))
 b.close()
