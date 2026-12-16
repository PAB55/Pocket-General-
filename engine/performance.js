'use strict';
(function(scope){
 // Bounded, local-only telemetry. Percentiles are computed on demand, never during gameplay.
 function createPerformanceMonitor(capacity=600){
  const samples=new Map();let lastFrame=null,lastPhase=null,lastBackend=null,snapAt=null,workerUses=0;
  const phases=['live','flight','yac','scramble'];
  const backends=['gpu-field','gpu-sprites','gpu-helmet','canvas-all22','canvas-helmet'];
  const record=(name,ms)=>{if(!Number.isFinite(ms)||ms<0)return;let b=samples.get(name);if(!b){b={values:new Float64Array(capacity),count:0,next:0};samples.set(name,b);}b.values[b.next]=ms;b.next=(b.next+1)%capacity;b.count=Math.min(capacity,b.count+1);if(name==='workerCommit')workerUses++;};
  const frame=(now,phase,backend=null)=>{if(!Number.isFinite(now))return;let key=backends.includes(backend)?backend:null;if(lastFrame!==null&&lastPhase===phase&&lastBackend===key&&now>=lastFrame){record('frameInterval',now-lastFrame);if(phases.includes(phase))record('phase-frame:'+phase,now-lastFrame);if(key)record('frame:'+key,now-lastFrame);}lastFrame=now;lastPhase=phase;lastBackend=key;};
  const draw=(ms,phase,backend)=>{record('draw',ms);if(phases.includes(phase)){record('phase-draw:'+phase,ms);if(backends.includes(backend))record('draw:'+backend,ms);}};
  const pause=()=>{lastFrame=null;lastPhase=null;lastBackend=null;snapAt=null;};
  const markSnap=now=>{pause();snapAt=now;};
  const rendered=(now,phase)=>{if(phase==='live'&&snapAt!==null){record('snapToFirstDraw',now-snapAt);snapAt=null;}};
  const stats=name=>{let b=samples.get(name);if(!b?.count)return null;let a=Array.from(b.values.subarray(0,b.count)).sort((x,y)=>x-y),p=q=>a[Math.max(0,Math.ceil(q*a.length)-1)];return {n:a.length,p50:p(.5),p95:p(.95),max:a.at(-1),mean:a.reduce((n,x)=>n+x,0)/a.length,over20:a.filter(x=>x>20).length,over50:a.filter(x=>x>50).length};};
  const snapshot=()=>({frameInterval:stats('frameInterval'),draw:stats('draw'),simulation:stats('simulation'),workerCommit:stats('workerCommit'),physicsWait:stats('physicsWait'),snapToFirstDraw:stats('snapToFirstDraw'),grade:stats('grade'),benchmark:stats('benchmark'),referenceWorker:stats('referenceWorker'),postPlay:stats('postPlay'),phases:Object.fromEntries(phases.map(k=>[k,{frame:stats('phase-frame:'+k),draw:stats('phase-draw:'+k)}])),backends:Object.fromEntries(backends.map(k=>[k,{frame:stats('frame:'+k),draw:stats('draw:'+k)}])),workerUses});
  const reset=()=>{samples.clear();workerUses=0;pause();};
  return {record,frame,draw,pause,markSnap,rendered,snapshot,reset};
 }
 if(typeof module!=='undefined')module.exports={createPerformanceMonitor};
 else scope.PGPerf=createPerformanceMonitor();
})(typeof window!=='undefined'?window:globalThis);
