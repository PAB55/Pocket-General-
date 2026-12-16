'use strict';
(function(){
 const api=window.PGEngine2,scene=window.PGEngine2Scene,biomechanics=window.PGEngine2Motion,$=id=>document.getElementById(id),field=$('field'),gpu=$('gpu'),g=field.getContext('2d'),W=420,H=420;
 let worker=null,request=0,timeline=null,pose=null,prior=null,next=null,motion=null,track=null,locomotion=null,batch=null,raf=0,playing=false,time=0,started=null,last=null,intervals=[];
 let backend='canvas';
 let lastHud=-Infinity;
 const camera=()=>scene.cameraFor($('camera').value,pose?.[1]??-5,timeline?.spot??40);
 function setupGPU(){try{return window.PGSpriteBatch?.createSpriteBatch(gpu,document)||null;}catch{return null;}}
 function selectRenderer(){if($('renderer').value==='gpu'){batch=batch||setupGPU();backend=batch?.available?'gpu':'canvas';}else backend='canvas';gpu.hidden=backend!=='gpu'||!timeline;}
 function drawField(cam){g.setTransform(field.width/W,0,0,field.height/H,0,0);scene.paintField(g,W,H,cam);}
 function labels(ctx,cam,gpuMode){
  for(const label of scene.yardLabels(cam))for(const x of [-18,18]){
   const p=scene.project(x,label.z,W,H,cam);
   if(gpuMode)batch.fieldText(label.value,p.x,p.y-10,26*p.scale,11*p.scale);
   else{ctx.fillStyle='#eaf2e5';ctx.font='bold '+(10*p.scale)+'px system-ui';ctx.textAlign='center';ctx.fillText(label.value,p.x,p.y-7);}
  }
 }
 function canvasDraw(cam){drawField(cam);labels(g,cam,false);if(timeline)scene.paintPlayers(g,timeline,pose,motion,W,H,cam,locomotion);}
 function draw(forceHud=false){
  if(timeline){scene.sampleMotion(timeline,time,pose,prior,next,motion);track.sampleInto(time,locomotion);}
  const cam=camera();
  if(backend==='gpu'&&timeline){
   try{
    if(!batch.begin(gpu.width,gpu.height,W,H)||!batch.setField({top:cam.spot+cam.top,depth:cam.depth,los:cam.spot,first:cam.spot+8}))throw Error('GPU field unavailable');
    labels(null,cam,true);scene.paintPlayers(batch.ctx,timeline,pose,motion,W,H,cam,locomotion);
    if(!batch.flush())throw Error('GPU lost');
   }catch{backend='canvas';gpu.hidden=true;canvasDraw(cam);}
  }else{gpu.hidden=true;canvasDraw(cam);}
  if(!timeline)return;
  const now=performance.now();
  if(forceHud||!playing||now-lastHud>=100){
   lastHud=now;$('seek').value=String(time);
   const fps=intervals.length?1000/(intervals.reduce((a,b)=>a+b,0)/intervals.length):null;
   $('status').textContent=backend.toUpperCase()+' · '+time.toFixed(2)+' / '+timeline.limit.toFixed(2)+' s · '+(fps?fps.toFixed(0)+' estimated FPS':'no frame sample');
  }
 }
 function stop(){playing=false;cancelAnimationFrame(raf);started=null;last=null;$('pause').disabled=true;}
 function tick(now){if(!playing)return;if(started===null)started=now-time*1000;if(last!==null&&now>last){intervals.push(now-last);if(intervals.length>120)intervals.shift();}last=now;time=Math.min(timeline.limit,(now-started)/1000);draw(time>=timeline.limit);if(time>=timeline.limit)stop();else raf=requestAnimationFrame(tick);}
 function play(){if(!timeline)return;stop();time=0;intervals=[];playing=true;$('pause').disabled=false;raf=requestAnimationFrame(tick);}
 function load(){stop();timeline=null;pose=prior=next=motion=track=locomotion=null;gpu.hidden=true;time=0;intervals=[];$('load').disabled=true;$('play').disabled=true;$('seek').disabled=true;$('status').textContent='Building physical snap…';if(worker)worker.terminate();const id=++request;
  function fail(message){if(id!==request)return;$('load').disabled=false;$('status').textContent='Simulation failed: '+message;}
  try{worker=new Worker('./engine/simulation-worker.js');worker.onerror=e=>fail(e.message||'worker error');worker.onmessage=e=>{if(id!==request||e.data.id!==id)return;if(!e.data.ok)return fail(e.data.error);try{timeline=api.createTimeline(e.data.result);pose=timeline.createPose();prior=timeline.createPose();next=timeline.createPose();motion=timeline.createPose();track=biomechanics.buildMotionTrack(timeline);locomotion=track.createPose();selectRenderer();$('seek').max=String(timeline.limit);$('seek').disabled=false;$('load').disabled=false;$('play').disabled=false;draw();}catch(err){fail(err.message);}};worker.postMessage({id,input:api.demoInput(Number($('movement').value)),job:{kind:'render-timeline'}});}catch(e){fail(e.message);}
 }
 $('load').onclick=load;$('play').onclick=play;$('pause').onclick=stop;$('renderer').onchange=()=>{stop();intervals=[];selectRenderer();draw();};$('camera').onchange=()=>{stop();intervals=[];draw(true);};$('seek').oninput=()=>{stop();time=Number($('seek').value);draw();};document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});draw(true);
})();
