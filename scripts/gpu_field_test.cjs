'use strict';
const fs=require('node:fs'),path=require('node:path');
function verifyField(source,renderer){
 const check=(ok,m)=>{if(!ok)throw Error(m);},lib=new Function('module',renderer+'\nreturn module.exports;')({exports:{}});
 const line=source.split('\n').find(x=>x.startsWith('function project(')),cl=(x,a,b)=>Math.max(a,Math.min(b,x));let cases=0,maxError=0;
 for(let depth of [42,50,58,68])for(let los of [1,25,50,80,99])for(let low of [-18,-10,0,7]){
  const W=420,H=378,sx=(W-16)/(160/3),top=low+depth,project=new Function('W','H','sx','VIEW_YARDS','viewTop','cl','helmet',line+'\nreturn project;')(W,H,sx,depth,()=>top,cl,false);
  for(let x of [-26.666, -13.3,0,13.3,26.666])for(let u of [0,.1,.5,.9,1]){let p={x,z:top-u*depth},q=project(p),world=lib.fieldWorldAt(q.x,q.y,W,H,los+top,depth),err=Math.max(Math.abs(world.x-p.x),Math.abs(world.yard-(p.z+los)));maxError=Math.max(err,maxError);check(err<1e-9,'Projection mismatch');cases++;}
 }
 function mock(fail=false){
  const calls={draws:[],uniforms:[],uploads:0},events={},noop=()=>{},gl=new Proxy({TRIANGLES:4,TRIANGLE_STRIP:5,VERTEX_SHADER:35633,FRAGMENT_SHADER:35632,COMPILE_STATUS:1,LINK_STATUS:2,createShader:t=>({type:t}),shaderSource:(s,src)=>s.source=src,getShaderParameter:s=>!(fail&&s.source.includes('uField')),getProgramParameter:()=>true,getAttribLocation:(_,name)=>({aPoint:0,aPos:0,aUV:1,aColor:2})[name],getUniformLocation:(_,name)=>name,isContextLost:()=>false,texSubImage2D(){calls.uploads++;},uniform4f(...args){calls.uniforms.push(args);},drawArrays(t,start,count){calls.draws.push([t,count]);}},{get:(o,k)=>k in o?o[k]:typeof k==='string'&&k.toUpperCase()===k?1:noop});
  const canvas={width:420,height:378,getContext:()=>gl,addEventListener(k,f){events[k]=f;}},doc={createElement(){return {width:0,height:0,getContext:()=>({fillRect:noop,fillText:noop,beginPath:noop,arc:noop,fill:noop})};}};
  return {batch:lib.createSpriteBatch(canvas,doc),calls,events};
 }
 const {batch,calls,events}=mock();let input={top:75,depth:50,los:35,first:45};check(batch.begin(630,567,420,378)&&batch.setField(input),'Field begin');batch.fieldText('30',100,100,56,23);batch.fieldText('30',320,100,56,23);batch.ctx.fillRect(12,12,5,5);check(batch.flush(),'flush');check(JSON.stringify(calls.draws)==='[[5,4],[4,18]]'&&batch.stats.fieldDraws===1&&batch.stats.drawCalls===1,'Field must draw before sprite batch');check(calls.uniforms[0].slice(1).join(',')==='75,50,35,45','Camera uniforms');check(calls.uploads===3,'Glyph cache');
 check(batch.begin(630,567,420,378)&&batch.setField({...input,top:80}),'Moving camera');batch.fieldText('30',100,110,56,23);batch.flush();check(calls.uploads===3&&calls.uniforms.at(-1)[1]===80,'Camera update / texture reuse');
 batch.begin(630,567,420,378);batch.ctx.fillRect(1,1,2,2);batch.flush();check(batch.stats.fieldDraws===0,'Field must reset each frame');
 check(!batch.setField({...input,depth:0}),'Reject invalid geometry');events.webglcontextlost({preventDefault(){}});check(!batch.available,'Context loss');
 let broken=mock(true);check(broken.batch.begin(630,567,420,378)&&!broken.batch.setField(input),'Field shader failure');broken.batch.ctx.fillRect(0,0,5,5);check(broken.batch.flush()&&broken.batch.stats.fieldDraws===0,'Sprite-only fallback');
 check(source.includes("gpuFrameActive&&$('vrenderer').value==='auto'&&paintGPUField()")&&source.includes("g=gpuLayers.overlayContext;rendererStatus('WebGL · field + batched player sprites')"),'Field integration missing');
 return {projectionCases:cases,maxError,fieldDraws:1,spriteDraws:1,shaderFailureFallback:true,contextLoss:true,glyphReuse:true};
}
module.exports=verifyField;
if(require.main===module){let root=path.join(__dirname,'..');console.log(verifyField(...['index.html','engine/gpu-sprites.js'].map(p=>fs.readFileSync(path.join(root,p),'utf8'))));}
