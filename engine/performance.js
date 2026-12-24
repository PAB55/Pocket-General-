'use strict';
(function(scope){
 // Bounded, local-only telemetry. Percentiles are computed on demand, never during gameplay.
 function createPerformanceMonitor(capacity=600){
  const samples=new Map(),surfaces=new Map(),stalls=[],opponentStates=['accepted','timeout','worker-error','invalid-receipt','state-mismatch','abandoned','unused'];const opponentCounts=Object.fromEntries(opponentStates.map(k=>[k,0]));let lastFrame=null,lastPhase=null,lastBackend=null,lastWidth=0,lastHeight=0,lastSurface=null,lastAt=null,drawSince=0,drawCount=0,stallCursor=0,snapAt=null,workerUses=0;
  const previewStages=['bridge','geometry','packing','submit'];
  const activePreviewPhase=phase=>phase==='live'||phase==='flight'||phase==='yac'||phase==='scramble';
  const backends=['gpu-field','gpu-sprites','gpu-helmet','gpu-engine2-preview','canvas-all22','canvas-helmet'];
  const record=(name,ms)=>{if(!Number.isFinite(ms)||ms<0)return;let b=samples.get(name);if(!b){b={values:new Float64Array(capacity),count:0,next:0};samples.set(name,b);}b.values[b.next]=ms;b.next=(b.next+1)%capacity;b.count=Math.min(capacity,b.count+1);if(name==='workerCommit')workerUses++;};
  // Only actual attempted opponent-worker transactions; no simulated/device inference.
  const recordOpponent=(status,wall,compute,snaps)=>{if(!opponentStates.includes(status)||!Number.isFinite(wall)||wall<0)return;opponentCounts[status]++;record('opponent:wall',wall);if(status==='accepted'){record('opponent:acceptedWall',wall);record('opponent:compute',compute);if(Number.isInteger(snaps)&&snaps>=0)record('opponent:snaps',snaps);}};
  const recordPreviewStage=(stage,ms,phase)=>{if(activePreviewPhase(phase)&&previewStages.includes(stage))record('preview:'+stage,ms);};
  const clearPreviewStages=()=>{for(const stage of previewStages)samples.delete('preview:'+stage);};
  const frame=(now,phase,backend=null,at=null,width=0,height=0)=>{
   if(!Number.isFinite(now))return;
   const key=backends.includes(backend)?backend:null;
   const surfaceOK=key&&Number.isInteger(width)&&width>0&&Number.isInteger(height)&&height>0;
   if(!surfaceOK)width=height=0;
   const sameSurface=lastBackend===key&&lastWidth===width&&lastHeight===height;
   if(!sameSurface||!lastSurface&&surfaceOK){
    lastSurface=null;
    if(surfaceOK){
     const id='surface:'+key+':'+width+'x'+height;
     if(!surfaces.has(id)&&surfaces.size>=6){
      const oldest=surfaces.keys().next().value;
      surfaces.delete(oldest);samples.delete(oldest);
     }
     // Keep the six most recently used sizes without reallocating per frame.
     surfaces.delete(id);surfaces.set(id,{backend:key,width,height});
     lastSurface=id;
    }
   }
   if(lastFrame!==null&&lastPhase===phase&&sameSurface&&now>=lastFrame){
    const gap=now-lastFrame;record('frameInterval',gap);if(key)record('frame:'+key,gap);if(lastSurface)record(lastSurface,gap);
    if(gap>50){
     // The preceding interval may include multiple draw calls. JS timing
     // never attributes compositor, GPU, worker, layout or scheduler time.
     stalls[stallCursor]={gap,phase,backend:key,at:lastAt,drawMs:drawCount?drawSince:null,drawCount};
     stallCursor=(stallCursor+1)%12;
    }
   }
   lastFrame=now;lastPhase=phase;lastBackend=key;lastWidth=width;lastHeight=height;lastAt=Number.isFinite(at)?at:null;
   drawSince=0;drawCount=0;
  };
  const draw=(ms,phase,backend)=>{
   record('draw',ms);
   if(backends.includes(backend)&&['live','flight','yac','scramble'].includes(phase))record('draw:'+backend,ms);
   if(lastFrame!==null&&phase===lastPhase&&(backends.includes(backend)?backend:null)===lastBackend&&Number.isFinite(ms)&&ms>=0){drawSince+=ms;drawCount++;}
  };
  const pause=()=>{lastFrame=null;lastPhase=null;lastBackend=null;lastWidth=lastHeight=0;lastSurface=null;lastAt=null;drawSince=0;drawCount=0;snapAt=null;};
  const markSnap=now=>{pause();snapAt=now;};
  const rendered=(now,phase)=>{if(phase==='live'&&snapAt!==null){record('snapToFirstDraw',now-snapAt);snapAt=null;}};
  const stats=name=>{let b=samples.get(name);if(!b?.count)return null;let a=Array.from(b.values.subarray(0,b.count)).sort((x,y)=>x-y),p=q=>a[Math.max(0,Math.ceil(q*a.length)-1)];return {n:a.length,p50:p(.5),p95:p(.95),max:a.at(-1),mean:a.reduce((n,x)=>n+x,0)/a.length,over20:a.filter(x=>x>20).length,over50:a.filter(x=>x>50).length};};
  const snapshot=()=>({frameInterval:stats('frameInterval'),draw:stats('draw'),simulation:stats('simulation'),workerCommit:stats('workerCommit'),physicsWait:stats('physicsWait'),snapToFirstDraw:stats('snapToFirstDraw'),grade:stats('grade'),benchmark:stats('benchmark'),referenceWorker:stats('referenceWorker'),postPlay:stats('postPlay'),surfaces:[...surfaces].map(([id,description])=>({...description,frame:stats(id)})).filter(s=>s.frame),stalls:stalls.map(x=>({...x})).sort((a,b)=>b.gap-a.gap),backends:Object.fromEntries(backends.map(k=>[k,{frame:stats('frame:'+k),draw:stats('draw:'+k)}])),previewStages:Object.fromEntries(previewStages.map(k=>[k,stats('preview:'+k)])),workerUses,opponent:{counts:{...opponentCounts},wall:stats('opponent:wall'),acceptedWall:stats('opponent:acceptedWall'),compute:stats('opponent:compute'),snaps:stats('opponent:snaps')}});
  const reset=()=>{samples.clear();surfaces.clear();stalls.length=0;stallCursor=0;workerUses=0;for(const k of opponentStates)opponentCounts[k]=0;pause();};
  return {record,recordOpponent,recordPreviewStage,clearPreviewStages,frame,draw,pause,markSnap,rendered,snapshot,reset};
 }
 if(typeof module!=='undefined')module.exports={createPerformanceMonitor};
 else scope.PGPerf=Object.assign(createPerformanceMonitor(),{createSession:createPerformanceMonitor});
})(typeof window!=='undefined'?window:globalThis);
