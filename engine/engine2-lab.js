'use strict';
(function(){
 const api=window.PGEngine2,scene=window.PGEngine2Scene,biomechanics=window.PGEngine2Motion,$=id=>document.getElementById(id),field=$('field'),gpu=$('gpu'),g=field.getContext('2d'),W=420,H=420;
 let worker=null,request=0,timeline=null,ball=null,pose=null,prior=null,next=null,motion=null,track=null,locomotion=null,batch=null,raf=0,playing=false,time=0,started=null,last=null,intervals=[];
 let contactPose=null;
 let backend='canvas',buildTimer=null,drawTimes=[];
 const meshes=window.PGEngine2Players3D,modelLayer=$('models'),artLayer=$('model-art');
 let modelBatch=null,activeModels='markers';
 const BUILD_TIMEOUT_MS=8000;
 function releaseWorker(){if(buildTimer!==null){clearTimeout(buildTimer);buildTimer=null;}if(worker){worker.terminate();worker=null;}}
 function stats(values){if(!values.length)return null;const ordered=values.slice().sort((a,b)=>a-b),q=p=>ordered[Math.ceil(p*ordered.length)-1];return {fps:1000/(values.reduce((a,b)=>a+b,0)/values.length),p50:q(.5),p95:q(.95),max:ordered.at(-1),n:values.length};}
 let lastHud=-Infinity;
 const camera=()=>scene.cameraFor($('camera').value,pose?.[1]??-5,timeline?.spot??40);
 const useMeshes=()=>!!(meshes&&timeline&&$('player-style').value==='mesh');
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
 function canvasDraw(cam){drawField(cam);labels(g,cam,false);if(timeline&&!useMeshes()){scene.paintPlayers(g,timeline,pose,motion,W,H,cam,locomotion,contactPose);if($('contact-guides').checked)scene.paintRunEvidence?.(g,timeline,time,pose,W,H,cam);if(ball)scene.paintBall(g,ball,W,H,cam);}}
 function drawMeshes(cam){
  const action=meshes.ballPose(timeline,time);
  const data=meshes.buildFaces(timeline,pose,locomotion,contactPose,W,H,cam,scene.project,action);
  let accelerated=false;
  if(backend==='gpu'){
   try{
    modelBatch=modelBatch||window.PGHelmetGPU?.createHelmetBatch(modelLayer);
    accelerated=!!(modelBatch?.begin(artLayer.width,artLayer.height,{width:W,height:H,near:1})&&modelBatch.submit(data.faces)&&modelBatch.flush());
   }catch{accelerated=false;}
  }
  const ctx=artLayer.getContext('2d');ctx.setTransform(artLayer.width/W,0,0,artLayer.height/H,0,0);ctx.clearRect(0,0,W,H);
  modelLayer.hidden=!accelerated;artLayer.hidden=false;
  if(!accelerated)meshes.paintFaces(ctx,data.faces);
  if($('contact-guides').checked)scene.paintRunEvidence?.(ctx,timeline,time,pose,W,H,cam);
  if(ball&&action.owner<0)scene.paintBall(ctx,ball,W,H,cam);
  activeModels=accelerated?'depth-tested 3D':'Canvas 3D';
 }
 function draw(forceHud=false){
  const drawStart=performance.now();
  if(timeline){scene.sampleMotion(timeline,time,pose,prior,next,motion);track.sampleInto(time,locomotion);if(ball)timeline.sampleBallInto(time,ball);if(contactPose)scene.sampleRunPose(timeline,time,pose,contactPose);}
  const cam=camera();field.parentElement?.classList.toggle('detail',$('camera').value==='detail');
  if(backend==='gpu'&&timeline){
   try{
    if(!batch.begin(gpu.width,gpu.height,W,H)||!batch.setField({top:cam.spot+cam.top,depth:cam.depth,los:cam.spot,first:cam.spot+8}))throw Error('GPU field unavailable');
    labels(null,cam,true);if(!useMeshes()){scene.paintPlayers(batch.ctx,timeline,pose,motion,W,H,cam,locomotion,contactPose);if($('contact-guides').checked)scene.paintRunEvidence?.(batch.ctx,timeline,time,pose,W,H,cam);if(ball)scene.paintBall(batch.ctx,ball,W,H,cam);}
    if(!batch.flush())throw Error('GPU lost');
   }catch{backend='canvas';gpu.hidden=true;canvasDraw(cam);}
  }else{gpu.hidden=true;canvasDraw(cam);}
  if(useMeshes())drawMeshes(cam);else{modelLayer.hidden=true;artLayer.hidden=true;activeModels='markers';}
  if(!timeline)return;
  const now=performance.now();if(playing){drawTimes.push(Math.max(0,now-drawStart));if(drawTimes.length>120)drawTimes.shift();}
  if(forceHud||!playing||now-lastHud>=100){
   lastHud=now;$('seek').value=String(time);
   const frame=stats(intervals),draw=stats(drawTimes);
   const summary=$('run-summary');
   if(timeline.blocksAt){
    const p=timeline.play,dead=timeline.possessionAt(time)==='dead',event=timeline.events.filter(e=>e.at<=time+1e-8&&time-e.at<=.42).at(-1);
    summary.hidden=false;summary.textContent=p.concept+' '+(p.direction<0?'LEFT':'RIGHT')+' · '+(dead?p.reason+' · '+p.gain+' yd · '+p.brokenTackles+' broken tackle(s)'+(p.yardsAfterAttempt===null?'':' · '+p.yardsAfterAttempt+' yd after the first recorded tackle attempt'):event?.kind==='cut'?'CUT READ':event?.kind==='broken'?'BROKEN TACKLE':timeline.possessionAt(time)==='qb'?'HANDOFF MESH':timeline.blocksAt(time).length+' active block(s)');
   }else summary.hidden=true;
   $('status').textContent=(timeline.play?(timeline.possessionAt(time)==='dead'?timeline.play.result+' · '+timeline.play.reason:timeline.possessionAt(time).toUpperCase())+' · ':'')+backend.toUpperCase()+' · '+activeModels+' · '+time.toFixed(2)+' / '+timeline.limit.toFixed(2)+' s · '+(frame?frame.fps.toFixed(0)+' estimated FPS · frame p50/p95 '+frame.p50.toFixed(1)+'/'+frame.p95.toFixed(1)+' ms · max '+frame.max.toFixed(1)+' ms · n='+frame.n:'no frame sample')+(draw?' · CPU draw p95 '+draw.p95.toFixed(1)+' ms':'');
  }
 }
 function stop(){playing=false;cancelAnimationFrame(raf);started=null;last=null;$('pause').disabled=true;}
 function tick(now){if(!playing)return;if(started===null)started=now-time*1000;if(last!==null&&now>last){intervals.push(now-last);if(intervals.length>120)intervals.shift();}last=now;time=Math.min(timeline.limit,(now-started)/1000);draw(time>=timeline.limit);if(time>=timeline.limit)stop();else raf=requestAnimationFrame(tick);}
 function play(){if(!timeline)return;stop();time=0;resetSamples();playing=true;$('pause').disabled=false;raf=requestAnimationFrame(tick);}
 function resetSamples(){intervals=[];drawTimes=[];lastHud=-Infinity;}
 function load(){stop();releaseWorker();timeline=null;contactPose=null;$('run-summary').hidden=true;ball=null;pose=prior=next=motion=track=locomotion=null;gpu.hidden=true;modelLayer.hidden=true;artLayer.hidden=true;time=0;resetSamples();$('load').disabled=true;$('play').disabled=true;$('seek').disabled=true;$('status').textContent='Building physical snap…';const id=++request;
  function fail(message){if(id!==request)return;request++;releaseWorker();timeline=null;gpu.hidden=true;$('load').disabled=false;$('play').disabled=true;$('seek').disabled=true;$('status').textContent='Simulation failed: '+message;}
  try{worker=new Worker('./engine/simulation-worker.js');worker.onerror=e=>fail(e.message||'worker error');worker.onmessageerror=()=>fail('invalid worker message');worker.onmessage=e=>{if(id!==request||e.data?.id!==id)return;if(!e.data.ok)return fail(e.data.error);try{const candidate=e.data.result?.version===3?api.createRunTimeline(e.data.result):e.data.result?.version===2?api.createPlayTimeline(e.data.result):api.createTimeline(e.data.result),candidateTrack=biomechanics.buildMotionTrack(candidate);releaseWorker();timeline=candidate;ball=timeline.createBall?.()||null;pose=timeline.createPose();prior=timeline.createPose();next=timeline.createPose();motion=timeline.createPose();track=candidateTrack;locomotion=track.createPose();contactPose=timeline.blocksAt?scene.createRunPose():null;selectRenderer();$('seek').max=String(timeline.limit);$('seek').disabled=false;$('load').disabled=false;$('play').disabled=false;draw(true);request++;}catch(err){fail(err.message);}};buildTimer=setTimeout(()=>fail('worker timed out; retry Build snap'),BUILD_TIMEOUT_MS);const clip=$('clip').value;worker.postMessage({id,input:clip==='run'?api.demoRunInput($('run-concept').value,Number($('run-direction').value),Number($('run-seed').value)):api.demoInput(Number($('movement').value)),job:clip==='run'?{kind:'render-run-timeline'}:clip==='pass'?{kind:'render-pass-timeline',receiver:Number($('receiver').value),type:$('throwtype').value,releaseTick:Number($('release').value)}:{kind:'render-timeline'}});}catch(e){fail(e.message);}
 }
 $('clip').onchange=()=>{const run=$('clip').value==='run';$('run-controls').hidden=!run;$('movement').disabled=run;for(const id of ['receiver','throwtype','release'])$(id).disabled=$('clip').value!=='pass';};
 $('player-style').onchange=()=>{stop();resetSamples();draw(true);};
 $('contact-guides').onchange=()=>draw(true);$('load').onclick=load;$('play').onclick=play;$('pause').onclick=stop;$('renderer').onchange=()=>{stop();resetSamples();selectRenderer();draw();};$('camera').onchange=()=>{stop();resetSamples();draw(true);};$('seek').oninput=()=>{if(!timeline)return;stop();time=Math.max(0,Math.min(timeline.limit,Number($('seek').value)||0));resetSamples();draw(true);};document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});window.addEventListener('pagehide',()=>{stop();if(worker){request++;releaseWorker();$('load').disabled=false;$('status').textContent='Build interrupted; retry Build snap';}});draw(true);
})();
