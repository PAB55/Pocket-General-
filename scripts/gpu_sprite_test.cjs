'use strict';
const fs=require('node:fs'),path=require('node:path');
function verifySprites(source,renderer){
 const check=(ok,m)=>{if(!ok)throw Error(m);},lib=new Function('module',renderer+'\nreturn module.exports;')({exports:{}});
 const calls={uploads:0,draws:0,vertices:0},events={},noop=()=>{},gl=new Proxy({getShaderParameter:()=>true,getProgramParameter:()=>true,getAttribLocation:()=>0,isContextLost:()=>false,texSubImage2D(){calls.uploads++;},bufferData(t,data){calls.data=Array.from(data);},drawArrays(t,start,count){calls.draws++;calls.vertices=count;}},{get:(o,k)=>k in o?o[k]:typeof k==='string'&&k.toUpperCase()===k?1:noop});
 const canvas={width:420,height:378,getContext:()=>gl,addEventListener(k,f){events[k]=f;}},doc={createElement(){return {width:0,height:0,getContext:()=>({fillRect:noop,beginPath:noop,arc:noop,fill:noop})};}};
 check(lib.rgba('#0a251b70').every(Number.isFinite),'RGBA conversion');
 check(JSON.stringify(lib.transformPoint(lib.multiply([1,0,0,1,5,6],[2,0,0,2,0,0]),2,3))==='[9,12]','Affine transform');
 const batch=lib.createSpriteBatch(canvas,doc),lines=source.split('\n'),i=lines.findIndex(x=>x.startsWith('function footballSprite(')),j=lines.findIndex((x,k)=>k>i&&x.startsWith('let coverageVisible'));
 const bodies=new Map(),draw=new Function('gpuLayers','spriteBody','const gpuFrameActive=true,cl=(v,a,b)=>Math.max(a,Math.min(b,v)),dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);'+lines.slice(i,j).join('\n')+'\nreturn footballSprite;')({batch},(def,col,role)=>{let key=[def,col,role].join(':');if(!bodies.has(key))bodies.set(key,{width:96,height:104});return bodies.get(key);});
 for(let frame=0;frame<6;frame++){check(batch.begin(630,567,420,378),'begin');for(let p=0;p<22;p++){let pose={run:.7,plant:.2,cycle:frame*.4+p*.9,engaged:p%3===0,heading:{x:.6,z:.8},accel:.2,turn:.1};draw(40+p*12,100+p*3,8.7,p<11,p%2?'#8d68cb':null,p%3?'WR':'QB',pose,null);}check(batch.flush(),'flush');check(calls.data.every(Number.isFinite)&&calls.vertices===batch.stats.quads*6&&batch.stats.drawCalls===1,'Invalid batched geometry');}
 check(calls.draws===6&&calls.uploads===bodies.size+2,'Atlas not reused or batching failed');
 events.webglcontextlost({preventDefault:noop});check(!batch.available&&!batch.begin(630,567,420,378),'Lost context must fallback');
 check(lib.createSpriteBatch({getContext:()=>null},doc)===null,'Unsupported GPU');
 check(source.includes("if(gpuFrameActive)g=gpuLayers.overlayContext")&&source.includes("if(gpuFrameActive&&!gpuLayers.batch.flush())")&&source.includes("g=baseContext;drawFrame();"),'Missing integration or fallback');
 check(source.includes("pointer-events:none!important")&&source.includes("cv.after(canvas,overlay)"),'Layer input or stacking risk');
 return {frames:6,playersPerFrame:22,drawCalls:calls.draws,atlasUploads:calls.uploads,quadsPerFrame:batch.stats.quads,contextLoss:true,fallback:true};
}
module.exports=verifySprites;
if(require.main===module){let root=path.join(__dirname,'..');console.log(verifySprites(...['index.html','engine/gpu-sprites.js'].map(p=>fs.readFileSync(path.join(root,p),'utf8'))));}
