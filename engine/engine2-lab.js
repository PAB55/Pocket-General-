'use strict';
(function(){
 const api=window.PGEngine2,scene=window.PGEngine2Scene,biomechanics=window.PGEngine2Motion,$=id=>document.getElementById(id),field=$('field'),gpu=$('gpu'),g=field.getContext('2d'),W=420,H=420;
 let worker=null,request=0,timeline=null,ball=null,pose=null,prior=null,next=null,motion=null,track=null,locomotion=null,batch=null,raf=0,playing=false,time=0,last=null,intervals=[];
 let contactPose=null,frameWatch=null,frameServiced=0,frameRecoveries=0;
 let backend='canvas',buildTimer=null,drawTimes=[];
 const qbAPI=window.PGEngine2QB,driveAPI=window.PGEngine2QBDrive;
 const playable=kind=>kind==='qb-play'||kind==='qb-drive'&&!!driveAPI;
 let drive=null,snapDrive=null,drivePending=false,snapRun=null;
 const snapNeed=()=>snapDrive?.need||8;
 function finalizeDrive(){
  if(drivePending&&drive&&timeline?.play){
   drive=driveAPI.after(drive,timeline.play);drivePending=false;
  }
 }
 let qbPhase='idle',qbChoice=null,qbInput=null,qbEscape=null;
 let rushPast=null,rushNow=null,rushReview=null;
 const qbActive=()=>['live','choose','resolving','flight'].includes(qbPhase);
 function updateQB(){
  if(!qbAPI)return;
  const panel=$('qb-lab'),kind=$('clip').value,on=playable(kind);
  panel.hidden=!on;
  if(!on){$('qb-rush-review').hidden=true;return;}
  const review=qbPhase==='result'&&rushReview;
  $('qb-rush-review').hidden=!review;
  if(review){
   const label=(rushReview.sack?'At the sack: ':'At release: ')+rushText(rushReview.read);
   if($('qb-rush-note').textContent!==label)$('qb-rush-note').textContent=label;
   const labelButton=rushReview.sack?'View sack':'View release';
   if($('qb-view-rush').textContent!==labelButton)$('qb-view-rush').textContent=labelButton;
  }
  panel.dataset.phase=qbPhase;
  const driveBoard=$('qb-drive-board'),driveMode=kind==='qb-drive';
  driveBoard.hidden=!driveMode;
  if(driveMode){
   const call=$('drive-play'),side=$('drive-side'),canCall=!qbActive()&&!$('load').disabled;
   call.disabled=!canCall;side.disabled=!canCall;
   $('drive-side-label').hidden=call.value==='pass';
   const d=drive||driveAPI.start(),label=qbPhase==='failed'?'Retry snap':d.ending?'Start new drive':d.plays?'Build next snap':'Build drive';
   if($('qb-build').textContent!==label)$('qb-build').textContent=label;
   const situation=$('qb-drive-situation'),recap=$('qb-drive-recap');
   const shown=qbPhase==='result'?d:(snapDrive||d);
   const header=d.ending?'DRIVE OVER · '+d.ending:driveAPI.describe(shown)+' · SNAP '+(shown.plays+1);
   const last=d.last?d.last.result+' · '+(d.last.gain>0?'+':'')+d.last.gain+' yd':'Drive starts at your 35.';
   const nextCall=call.value==='pass'?driveAPI.concept(shown):call.value+(Number(side.value)<0?' LEFT':' RIGHT');
   const detail=d.ending?d.plays+' snap(s) · '+last:('Play call: '+nextCall+' · '+last);
   if(situation.textContent!==header)situation.textContent=header;
   if(recap.textContent!==detail)recap.textContent=detail;
  }else if($('qb-build').textContent!=='Build QB snap')$('qb-build').textContent='Build QB snap';
  $('qb-build').hidden=!['idle','result','failed'].includes(qbPhase);
  $('qb-build').disabled=$('load').disabled;
  $('qb-snap').hidden=qbPhase!=='ready';
  $('qb-snap').disabled=qbPhase!=='ready';
  $('qb-targets').hidden=qbPhase!=='live'&&qbPhase!=='choose';
  $('qb-passes').hidden=qbPhase!=='choose';
  for(const b of $('qb-targets').querySelectorAll('button')){
   const i=Number(b.dataset.target);
   b.disabled=qbPhase!=='live'||!qbAPI.select(time,timeline?.limit,i);
   b.setAttribute('aria-pressed',String(qbChoice?.receiver===i));
  }
  const live=qbPhase==='live',rolling=!!qbEscape?.direction;
  $('qb-movement').hidden=!live;
  for(const b of $('qb-movement').querySelectorAll('[data-move]')){
   b.hidden=!!qbEscape;
   b.disabled=!live||!!qbEscape||!qbAPI.escape(time,timeline?.limit,Number(b.dataset.move));
  }
  $('qb-away').hidden=!rolling;
  $('qb-away').disabled=!live||!rolling||!awayJob();
  const help={idle:'Build the snap to start.',ready:snapRun?'Snap to run the designed handoff.':'Snap, read the defense, then tap a receiver.',live:rolling?'Rolling '+(qbEscape.direction<0?'left':'right')+'. Look for a receiver working back to you'+($('qb-away').disabled?'. Get outside to throw it away.':', or throw it away.'):qbEscape?'Stepping up. Keep reading downfield.':'Tap a receiver, or move if the rush closes in.',choose:'Read frozen: '+(qbAPI.names[qbChoice?.receiver]||'')+'. Choose a throw or resume the read.',resolving:'Resolving the snap…',flight:'Play in progress…',result:driveMode?(drive?.ending?'Drive complete. Review the last play or start a new drive.':'Snap complete. Review the play or build the next snap.'):'Snap complete. Replay, scrub, or build another snap.',failed:'Build the snap to retry.'}[qbPhase];
  if($('qb-help').textContent!==help)$('qb-help').textContent=help;
 }
 function snapQB(){
  if(qbPhase!=='ready'||!timeline)return;
  if(snapRun){load({kind:'render-run-timeline'},0);return;}
  qbPhase='live';qbChoice=null;time=0;resetSamples();playing=true;last=null;
  $('load').disabled=true;$('seek').disabled=true;$('play').disabled=true;$('pause').disabled=true;
  updateQB();startFrames();
 }
 function chooseQB(i){
  if(qbPhase!=='live')return;
  const choice=qbAPI.select(time,timeline.limit,i);if(!choice)return;
  stop();qbChoice=choice;time=choice.releaseTick/qbAPI.hz;qbPhase='choose';draw(true);updateQB();
 }
 function resumeQB(){
  if(qbPhase!=='choose')return;
  qbChoice=null;qbPhase='live';playing=true;last=null;updateQB();startFrames();
 }
 function moveQB(direction){
  if(qbPhase!=='live'||qbEscape)return;
  const job=qbAPI.escape(time,timeline.limit,direction);if(!job)return;
  qbEscape=job.escape;load(job,qbEscape.tick/qbAPI.hz,true);
 }
 function awayJob(){
  // Use the exact worker tick, not the interpolated display position near the box boundary.
  const cue=qbAPI.escape(time,timeline.limit,0);if(!cue)return null;
  const at=cue.escape.tick/qbAPI.hz;
  timeline.sampleInto(at,prior);
  return qbAPI.throwAway(at,timeline.limit,prior[0]);
 }
 function awayQB(){
  if(qbPhase!=='live'||!qbEscape?.direction)return;
  const job=awayJob();if(job)load(job,job.releaseTick/qbAPI.hz);
 }
 function throwQB(type){
  if(qbPhase!=='choose')return;
  const job=qbAPI.pass(qbChoice,type);if(job)load(job,time);
 }

 const meshes=window.PGEngine2Players3D,modelLayer=$('models'),artLayer=$('model-art');
 let modelBatch=null,activeModels='markers',canvasFieldKey='',liveRaster=0;
 const BUILD_TIMEOUT_MS=8000;
 function releaseWorker(){if(buildTimer!==null){clearTimeout(buildTimer);buildTimer=null;}if(worker){worker.terminate();worker=null;}}
 function stats(values){if(!values.length)return null;const ordered=values.slice().sort((a,b)=>a-b),q=p=>ordered[Math.ceil(p*ordered.length)-1];return {fps:1000/(values.reduce((a,b)=>a+b,0)/values.length),p50:q(.5),p95:q(.95),max:ordered.at(-1),n:values.length};}
 let lastHud=-Infinity;
 const camera=()=>scene.cameraFor($('camera').value,pose?.[1]??-5,timeline?.spot??40);
 const useMeshes=()=>!!(meshes&&timeline&&$('player-style').value==='mesh');
 function setupGPU(){try{return window.PGSpriteBatch?.createSpriteBatch(gpu,document)||null;}catch{return null;}}
 function selectRenderer(){if($('renderer').value==='gpu'){batch=batch||setupGPU();backend=batch?.available?'gpu':'canvas';}else backend='canvas';gpu.hidden=backend!=='gpu'||!timeline;}
 function drawField(cam){g.setTransform(field.width/W,0,0,field.height/H,0,0);scene.paintField(g,W,H,cam,snapNeed());}
 function labels(ctx,cam,gpuMode){
  for(const label of scene.yardLabels(cam))for(const x of [-18,18]){
   const p=scene.project(x,label.z,W,H,cam);
   if(gpuMode)batch.fieldText(label.value,p.x,p.y-10,26*p.scale,11*p.scale);
   else{ctx.fillStyle='#eaf2e5';ctx.font='bold '+(10*p.scale)+'px system-ui';ctx.textAlign='center';ctx.fillText(label.value,p.x,p.y-7);}
  }
 }
 function canvasDraw(cam){
  const meshesOn=useMeshes(),key=meshesOn?[field.width,field.height,cam.top,cam.depth,cam.spot,snapNeed()].join(':'):'';
  // In 3D mode players and the ball have their own layers. A stationary field can stay painted.
  if(!key||key!==canvasFieldKey){drawField(cam);labels(g,cam,false);canvasFieldKey=key;}
  if(timeline&&!meshesOn){scene.paintPlayers(g,timeline,pose,motion,W,H,cam,locomotion,contactPose);if($('contact-guides').checked)scene.paintRunEvidence?.(g,timeline,time,pose,W,H,cam);if(ball)scene.paintBall(g,ball,W,H,cam);}}
 function drawMeshes(cam){
  const action=!timeline.play&&(qbPhase==='ready'||qbActive())?{owner:0}:meshes.ballPose(timeline,time);
  let accelerated=false;
  if(backend==='gpu'){
   try{
    modelBatch=modelBatch||window.PGHelmetGPU?.createHelmetBatch(modelLayer);
    if(modelBatch?.begin(artLayer.width,artLayer.height,{width:W,height:H,near:1})){
     const data=meshes.buildFaces(timeline,pose,locomotion,contactPose,W,H,cam,scene.project,action);
     accelerated=!!(modelBatch.submit(data.faces)&&modelBatch.flush());
    }
   }catch{accelerated=false;}
  }
  const ctx=artLayer.getContext('2d');ctx.setTransform(artLayer.width/W,0,0,artLayer.height/H,0,0);ctx.clearRect(0,0,W,H);
  modelLayer.hidden=!accelerated;artLayer.hidden=false;
  if(!accelerated)meshes.paintFaces(ctx,meshes.buildFaces(timeline,pose,locomotion,contactPose,W,H,cam,scene.project,action,true).faces);
  if($('contact-guides').checked)scene.paintRunEvidence?.(ctx,timeline,time,pose,W,H,cam);
  if(ball&&action.owner<0)scene.paintBall(ctx,ball,W,H,cam);
  drawQBLabels(ctx,cam);
  activeModels=accelerated?'depth-tested 3D':'Canvas 3D';
 }
 function drawQBLabels(ctx,cam){
  if(snapRun||qbPhase!=='ready'&&qbPhase!=='live'&&qbPhase!=='choose')return;
  ctx.font='bold 10px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
  for(let i=0;i<qbAPI.names.length;i++){
   const j=(1+i)*2,p=scene.project(pose[j],pose[j+1],W,H,cam);
   if(p.x<13||p.x>W-13||p.y<25||p.y>H-8)continue;
   const active=qbChoice?.receiver===i;
   ctx.fillStyle=active?'#fbd27d':'#142f25dd';ctx.fillRect(p.x-10,p.y-27,20,14);
   ctx.fillStyle=active?'#1d2723':'#ffffff';ctx.fillText(qbAPI.names[i],p.x,p.y-20);
  }
 }
 function readRush(at){
  if(!timeline||!qbAPI||at<=0)return {level:'clear',lane:null,rusher:null};
  const from=Math.max(0,at-.12);
  timeline.sampleInto(at,rushNow);timeline.sampleInto(from,rushPast);
  return qbAPI.pressure(timeline.entities,rushNow,rushPast,at-from);
 }
 function rushText(read){
  if(read.level==='clear')return 'Pocket clear';
  const side=read.lane==='middle'?'up the middle':'from the '+read.lane;
  return (read.level==='pressure'?'Pressure ':'Closing ')+side;
 }
 function drawRush(){
  if(!qbAPI)return;
  const cue=$('rush-cue'),marker=$('rush-marker');
  const live=timeline&&!snapRun&&(qbPhase==='live'||qbPhase==='choose');
  const reviewing=!live&&qbPhase==='result'&&rushReview&&Math.abs(time-rushReview.at)<.017;
  if(!live&&!reviewing){cue.hidden=marker.hidden=true;return;}
  if(reviewing)timeline.sampleInto(rushReview.at,rushNow);
  const read=reviewing?rushReview.read:readRush(time),text=rushText(read);
  cue.hidden=false;
  if(cue.dataset.level!==read.level)cue.dataset.level=read.level;
  if(cue.textContent!==text)cue.textContent=text;
  marker.hidden=read.rusher===null;
  if(!marker.hidden){
   const cam=scene.cameraFor($('camera').value,rushNow[1],timeline.spot),j=read.rusher*2,p=scene.project(rushNow[j],rushNow[j+1],W,H,cam);
   marker.dataset.level=read.level;
   marker.style.left=p.x/W*100+'%';marker.style.top=p.y/H*100+'%';
  }
 }
 function draw(forceHud=false){
  const drawStart=performance.now();
  if(!qbActive()&&(!playing||backend==='gpu'))liveRaster=0;
  else if(!liveRaster)liveRaster=Math.max(420,Math.min(840,Math.round((field.clientWidth||W)*Math.min(window.devicePixelRatio||1,1.65))));
  const cap=liveRaster||840;
  for(const layer of [field,gpu,modelLayer,artLayer])if(layer.width!==cap||layer.height!==cap){layer.width=layer.height=cap;canvasFieldKey='';}

  if(timeline){scene.sampleMotion(timeline,time,pose,prior,next,motion);track.sampleInto(time,locomotion);if(ball)timeline.sampleBallInto(time,ball);if(contactPose)scene.sampleRunPose(timeline,time,pose,contactPose);}
  const cam=camera();field.parentElement?.classList.toggle('detail',$('camera').value==='detail');
  if(backend==='gpu'&&timeline){
   try{
    if(!batch.begin(gpu.width,gpu.height,W,H)||!batch.setField({top:cam.spot+cam.top,depth:cam.depth,los:cam.spot,first:cam.spot+snapNeed()<100?cam.spot+snapNeed():-100}))throw Error('GPU field unavailable');
    labels(null,cam,true);if(!useMeshes()){scene.paintPlayers(batch.ctx,timeline,pose,motion,W,H,cam,locomotion,contactPose);if($('contact-guides').checked)scene.paintRunEvidence?.(batch.ctx,timeline,time,pose,W,H,cam);if(ball)scene.paintBall(batch.ctx,ball,W,H,cam);}
    if(!batch.flush())throw Error('GPU lost');
   }catch{backend='canvas';gpu.hidden=true;canvasDraw(cam);}
  }else{gpu.hidden=true;canvasDraw(cam);}
  if(useMeshes())drawMeshes(cam);else{modelLayer.hidden=true;artLayer.hidden=true;activeModels='markers';}
  if(!timeline&&qbAPI){$('rush-cue').hidden=$('rush-marker').hidden=true;}
  if(playing){drawTimes.push(Math.max(0,performance.now()-drawStart));if(drawTimes.length>120)drawTimes.shift();}
  updateHUD(forceHud);
 }
 function updateHUD(forceHud=false){
  if(!timeline)return;
  const now=performance.now();
  if(forceHud||!playing||now-lastHud>=100){
   lastHud=now;updateQB();drawRush();$('seek').value=String(time);
   const frame=stats(intervals),draw=stats(drawTimes);
   const summary=$('run-summary');
   if(timeline.blocksAt){
    const p=timeline.play,dead=timeline.possessionAt(time)==='dead',event=timeline.events.filter(e=>e.at<=time+1e-8&&time-e.at<=.42).at(-1);
    summary.hidden=false;summary.textContent=p.concept+' '+(p.direction<0?'LEFT':'RIGHT')+' · '+(dead?p.reason+' · '+p.gain+' yd · '+p.brokenTackles+' broken tackle(s)'+(p.yardsAfterAttempt===null?'':' · '+p.yardsAfterAttempt+' yd after the first recorded tackle attempt'):event?.kind==='cut'?'CUT READ':event?.kind==='broken'?'BROKEN TACKLE':timeline.possessionAt(time)==='qb'?'HANDOFF MESH':timeline.blocksAt(time).length+' active block(s)');
   }else summary.hidden=true;
   $('status').textContent=(timeline.play?(timeline.possessionAt(time)==='dead'?timeline.play.result+(timeline.play.reason===timeline.play.result?'':' · '+timeline.play.reason):timeline.possessionAt(time).toUpperCase())+' · ':'')+backend.toUpperCase()+' · '+activeModels+' · '+time.toFixed(2)+' / '+timeline.limit.toFixed(2)+' s'+(qbPhase==='result'&&time>=timeline.limit&&timeline.play?' · '+timeline.play.gain+' yd':'')+' · '+(frame?frame.fps.toFixed(0)+' estimated FPS · frame p50/p95 '+frame.p50.toFixed(1)+'/'+frame.p95.toFixed(1)+' ms · max '+frame.max.toFixed(1)+' ms · n='+frame.n+(frameRecoveries?' · '+frameRecoveries+' clock recoveries':''):'no frame sample')+(draw?' · CPU draw p95 '+draw.p95.toFixed(1)+' ms':'');
  }
 }
 // Some browsers miss foreground animation callbacks while ordinary tasks
 // are still running. Only resolved plays may use the fallback clock: live
 // decision time must never advance without its usual animation callback.
 function stopFrames(){
  cancelAnimationFrame(raf);last=null;
  if(frameWatch!==null){window.clearInterval(frameWatch);frameWatch=null;}
 }
 function startFrames(){
  if(document.hidden)return;
  frameServiced=performance.now();
  raf=requestAnimationFrame(()=>tick());
  if(qbPhase!=='live'&&window.setInterval){
   frameWatch=window.setInterval(()=>{
    if(!playing||document.hidden||performance.now()-frameServiced<110)return;
    frameRecoveries++;cancelAnimationFrame(raf);tick(true);
   },60);
  }
 }
 function stop(){playing=false;stopFrames();$('pause').disabled=true;}
 function tick(recover=false){
  if(!playing||document.hidden)return;
  const now=performance.now();frameServiced=now;
  if(last!==null&&now>last){intervals.push(now-last);if(intervals.length>120)intervals.shift();}
  // Keep the live read fair. Once a play resolves, allow more visual catch-up
  // under load, but land on the recorded exchange, release and arrival frames.
  const stamp=last===null?now:Math.max(last,now);
  if(last!==null){
   const maxStep=qbPhase==='live'?50:160;
   let target=Math.min(timeline.limit,time+Math.min(maxStep,stamp-last)/1000);
   const p=timeline.play;
   if(p)for(const event of [p.mesh,p.release,p.arrival]){
    if(Number.isFinite(event)&&event>time+1e-8&&event<target)target=event;
   }
   time=target;
  }
  last=stamp;
  if(time>=timeline.limit&&qbPhase==='live'){stop();load(qbAPI.expire(timeline.limit),time);return;}
  if(time>=timeline.limit&&qbPhase==='flight'){
   qbPhase='result';finalizeDrive();$('load').disabled=$('seek').disabled=$('play').disabled=false;
  }
  // A missing compositor callback is not permission to submit more canvas work.
  // Recover the result and controls independently, then paint on the next RAF.
  if(time>=timeline.limit){
   stop();
   if(recover){updateHUD(true);raf=requestAnimationFrame(()=>draw(true));}
   else draw(true);
  }else{
   if(recover)updateHUD();else draw();
   raf=requestAnimationFrame(()=>tick());
  }
 }
 function play(){if(!timeline||qbActive()||qbPhase==='ready')return;stop();time=0;resetSamples();playing=true;$('pause').disabled=false;startFrames();}
 function resetSamples(){intervals=[];drawTimes=[];lastHud=-Infinity;frameRecoveries=0;}
 function load(shot=null,fromTime=0,moving=false){
  stop();releaseWorker();const clip=$('clip').value,isQB=playable(clip)&&!!qbAPI,driveMode=clip==='qb-drive'&&!!driveAPI;
  if(!shot){
   timeline=null;contactPose=null;$('run-summary').hidden=true;ball=null;pose=prior=next=motion=track=locomotion=null;
   gpu.hidden=true;modelLayer.hidden=true;artLayer.hidden=true;time=0;
   snapRun=null;rushReview=null;
   if(driveMode){
    if(!drive||drive.ending)drive=driveAPI.start();snapDrive=drive;drivePending=false;
    const name=$('drive-play').value,direction=Number($('drive-side').value);
    if(name==='pass')qbInput=driveAPI.input(snapDrive,api.demoInput);
    else{snapRun={name,direction};qbInput=driveAPI.runInput(snapDrive,name,direction,api.demoInput,api.demoRunInput);}
   }else{drive=snapDrive=null;drivePending=false;qbInput=isQB?api.demoInput(0):null;}
   qbPhase='idle';qbChoice=null;qbEscape=null;
  }else qbPhase='resolving';
  resetSamples();$('load').disabled=true;$('play').disabled=true;$('seek').disabled=true;
  $('status').textContent=shot?'Resolving physical snap…':'Building physical snap…';updateQB();const id=++request;
  function fail(message){
   if(id!==request)return;request++;releaseWorker();timeline=null;gpu.hidden=true;modelLayer.hidden=true;artLayer.hidden=true;
   $('load').disabled=false;$('play').disabled=true;$('seek').disabled=true;qbPhase=isQB?'failed':'idle';updateQB();$('status').textContent='Simulation failed: '+message;
  }
  try{
   worker=new Worker('./engine/simulation-worker.js?v=710');
   worker.onerror=e=>fail(e.message||'worker error');worker.onmessageerror=()=>fail('invalid worker message');
   worker.onmessage=e=>{
    if(id!==request||e.data?.id!==id)return;if(!e.data.ok)return fail(e.data.error);
    try{
     const receipt=e.data.result,candidate=receipt?.version===3?api.createRunTimeline(receipt):receipt?.version===2?api.createPlayTimeline(receipt):api.createTimeline(receipt);
     if(isQB&&receipt.version!==(shot?.kind==='render-run-timeline'?3:shot&&!moving?2:1))throw Error('Unexpected playable timeline');
     const candidateTrack=biomechanics.buildMotionTrack(candidate);releaseWorker();timeline=candidate;
     ball=timeline.createBall?.()||null;pose=timeline.createPose();prior=timeline.createPose();next=timeline.createPose();motion=timeline.createPose();
     track=candidateTrack;locomotion=track.createPose();contactPose=timeline.blocksAt||Number.isInteger(timeline.play?.sackRusher)?scene.createRunPose():null;
     rushPast=timeline.createPose();rushNow=timeline.createPose();
     if(isQB&&shot&&!moving&&!snapRun){
      const p=timeline.play,sack=p.result==='SACK',at=sack?timeline.limit:p.release;
      if(at!==null){
       let read=readRush(at);
       if(sack&&Number.isInteger(p.sackRusher)){
        timeline.sampleInto(at,rushNow);
        const x=rushNow[p.sackRusher*2]-rushNow[0];
        read={level:'pressure',lane:x<-.7?'left':x>.7?'right':'middle',rusher:p.sackRusher};
       }
       rushReview={sack,at,read};
      }
     }
     if(shot)time=Math.min(fromTime,timeline.limit);
     qbPhase=isQB?(moving?'live':shot?(time<timeline.limit?'flight':'result'):'ready'):'idle';
     if(shot&&!moving&&driveMode){drivePending=true;if(qbPhase==='result')finalizeDrive();}
     selectRenderer();
     $('seek').max=String(timeline.limit);$('seek').disabled=qbPhase==='ready'||moving||qbPhase==='flight';
     $('load').disabled=moving||qbPhase==='flight';$('play').disabled=$('seek').disabled;
     if(moving||qbPhase==='flight'){playing=true;startFrames();}
     draw(true);request++;
    }catch(err){fail(err.message);}
   };
   buildTimer=setTimeout(()=>fail('worker timed out; retry Build snap'),BUILD_TIMEOUT_MS);
   worker.postMessage({id,input:isQB?qbInput:clip==='run'?api.demoRunInput($('run-concept').value,Number($('run-direction').value),Number($('run-seed').value)):api.demoInput(Number($('movement').value)),
    job:(shot&&qbEscape?{...shot,escape:qbEscape}:shot)||(clip==='run'?{kind:'render-run-timeline'}:clip==='pass'?{kind:'render-pass-timeline',receiver:Number($('receiver').value),type:$('throwtype').value,releaseTick:Number($('release').value)}:{kind:'render-timeline'})});
  }catch(e){fail(e.message);}
 }
 $('clip').onchange=()=>{
  const kind=$('clip').value,hadQB=qbPhase!=='idle'||!!qbInput;
  if(hadQB||playable(kind)){stop();request++;releaseWorker();timeline=null;qbPhase='idle';qbChoice=null;qbInput=null;qbEscape=null;drive=snapDrive=null;snapRun=null;drivePending=false;selectRenderer();$('status').textContent='Ready';$('seek').disabled=$('play').disabled=true;$('load').disabled=false;draw();}
  $('run-controls').hidden=kind!=='run';$('movement').disabled=kind==='run'||playable(kind);
  for(const id of ['receiver','throwtype','release'])$(id).disabled=kind!=='pass';
  updateQB();
 };
 if(qbAPI){
  const changeDriveCall=()=>{if(qbPhase==='ready'&&$('clip').value==='qb-drive')load();else updateQB();};
  $('drive-play').onchange=changeDriveCall;$('drive-side').onchange=changeDriveCall;
  $('qb-build').onclick=()=>{if(!qbActive())load();};$('qb-snap').onclick=snapQB;$('qb-resume').onclick=resumeQB;
  $('qb-away').onclick=awayQB;
  $('qb-view-rush').onclick=()=>{if(qbPhase==='result'&&rushReview){stop();time=rushReview.at;resetSamples();draw(true);}};
  for(const b of $('qb-movement').querySelectorAll('[data-move]'))b.onclick=()=>moveQB(Number(b.dataset.move));
  for(const b of $('qb-targets').querySelectorAll('button'))b.onclick=()=>chooseQB(Number(b.dataset.target));
  for(const b of $('qb-passes').querySelectorAll('[data-pass]'))b.onclick=()=>throwQB(b.dataset.pass);
 }
 $('player-style').onchange=()=>refreshView();
 function refreshView(){if(!qbActive())stop();resetSamples();draw(true);}
 $('contact-guides').onchange=()=>draw(true);$('load').onclick=()=>{if(!qbActive())load();};$('play').onclick=play;$('pause').onclick=()=>{if(!qbActive()){stop();draw(true);}};$('renderer').onchange=()=>{selectRenderer();refreshView();};$('camera').onchange=refreshView;$('seek').oninput=()=>{if(!timeline||qbActive()||qbPhase==='ready')return;stop();time=Math.max(0,Math.min(timeline.limit,Number($('seek').value)||0));resetSamples();draw(true);};document.addEventListener('visibilitychange',()=>{if(document.hidden){if(qbPhase==='live'||qbPhase==='flight')stopFrames();else stop();}else if((qbPhase==='live'||qbPhase==='flight')&&playing){stopFrames();startFrames();}});window.addEventListener('pagehide',()=>{stop();if(worker){request++;releaseWorker();$('load').disabled=false;if(playable($('clip').value))qbPhase='failed';updateQB();$('status').textContent='Build interrupted; retry Build snap';}});draw(true);
})();
