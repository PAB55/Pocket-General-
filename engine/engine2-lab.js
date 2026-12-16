'use strict';
(function(){
 const api=window.PGEngine2,$=id=>document.getElementById(id),field=$('field'),gpu=$('gpu'),g=field.getContext('2d'),W=420,H=420;
 let worker=null,request=0,timeline=null,pose=null,batch=null,raf=0,playing=false,time=0,started=null,last=null,intervals=[];
 let backend='canvas';
 const project=(x,z)=>api.project(x,z,W,H);
 function setupGPU(){try{return window.PGSpriteBatch?.createSpriteBatch(gpu,document)||null;}catch{return null;}}
 function selectRenderer(){if($('renderer').value==='gpu'){batch=batch||setupGPU();backend=batch?.available?'gpu':'canvas';}else backend='canvas';gpu.hidden=backend!=='gpu';}
 function drawField(){
  g.setTransform(field.width/W,0,0,field.height/H,0,0);g.fillStyle='#17392b';g.fillRect(0,0,W,H);
  const left=project(-80/3,0).x,right=project(80/3,0).x;
  g.fillStyle='#286145';g.fillRect(left,0,right-left,H);
  g.font='10px system-ui';g.textBaseline='middle';
  for(let z=-10;z<=40;z+=5){const y=project(0,z).y;if(y<0||y>H)continue;if(z%10===0){g.fillStyle='#ffffff0b';g.fillRect(left,y,right-left,project(0,z-5).y-y);}
   g.strokeStyle=z===0?'#63bdf5':'#ffffff55';g.lineWidth=z===0?2:1;g.beginPath();g.moveTo(left,y);g.lineTo(right,y);g.stroke();g.fillStyle='#d9e9d9';g.fillText(String(timeline?timeline.spot+z:z),left+5,y-7);}
  g.strokeStyle='#d9e9d9';g.strokeRect(left,0,right-left,H);
 }
 function markers(ctx){
  for(let i=0;i<timeline.entities.length;i++){const e=timeline.entities[i],p=project(pose[2*i],pose[2*i+1]),r=e.id==='QB'?6:4.5;ctx.fillStyle='#11251b';ctx.beginPath();ctx.arc(p.x,p.y+1.5,r+1,0,Math.PI*2);ctx.fill();ctx.fillStyle=e.id==='QB'?'#ffd374':e.team==='offense'?'#f2f8f4':'#e87575';ctx.beginPath();ctx.arc(p.x,p.y,r,0,Math.PI*2);ctx.fill();}
 }
 function draw(){drawField();if(!timeline)return;timeline.sampleInto(time,pose);
  if(backend==='gpu'){try{if(!batch.begin(gpu.width,gpu.height,W,H))throw Error('GPU unavailable');markers(batch.ctx);if(!batch.flush())throw Error('GPU lost');}catch{backend='canvas';gpu.hidden=true;markers(g);}}else markers(g);
  $('seek').value=String(time);const fps=intervals.length?1000/(intervals.reduce((a,b)=>a+b,0)/intervals.length):null;
  $('status').textContent=backend.toUpperCase()+' · '+time.toFixed(2)+' / '+timeline.limit.toFixed(2)+' s · '+(fps?fps.toFixed(0)+' estimated FPS':'no frame sample');
 }
 function stop(){playing=false;cancelAnimationFrame(raf);started=null;last=null;$('pause').disabled=true;}
 function tick(now){if(!playing)return;if(started===null)started=now-time*1000;if(last!==null&&now>last){intervals.push(now-last);if(intervals.length>120)intervals.shift();}last=now;time=Math.min(timeline.limit,(now-started)/1000);draw();if(time>=timeline.limit)stop();else raf=requestAnimationFrame(tick);}
 function play(){if(!timeline)return;stop();time=0;intervals=[];playing=true;$('pause').disabled=false;raf=requestAnimationFrame(tick);}
 function load(){stop();timeline=null;pose=null;time=0;intervals=[];$('load').disabled=true;$('play').disabled=true;$('seek').disabled=true;$('status').textContent='Building physical snap…';if(worker)worker.terminate();const id=++request;
  function fail(message){if(id!==request)return;$('load').disabled=false;$('status').textContent='Simulation failed: '+message;}
  try{worker=new Worker('./engine/simulation-worker.js');worker.onerror=e=>fail(e.message||'worker error');worker.onmessage=e=>{if(id!==request||e.data.id!==id)return;if(!e.data.ok)return fail(e.data.error);try{timeline=api.createTimeline(e.data.result);pose=timeline.createPose();selectRenderer();$('seek').max=String(timeline.limit);$('seek').disabled=false;$('load').disabled=false;$('play').disabled=false;draw();}catch(err){fail(err.message);}};worker.postMessage({id,input:api.demoInput(Number($('movement').value)),job:{kind:'render-timeline'}});}catch(e){fail(e.message);}
 }
 $('load').onclick=load;$('play').onclick=play;$('pause').onclick=stop;$('renderer').onchange=()=>{stop();intervals=[];selectRenderer();draw();};$('seek').oninput=()=>{stop();time=Number($('seek').value);draw();};document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});drawField();
})();
