'use strict';
(function(scope){
 // Bounded, local-only telemetry. Percentiles are computed on demand, never during gameplay.
 function createPerformanceMonitor(capacity=600){
  const samples=new Map();let lastFrame=null,lastPhase=null,snapAt=null,workerUses=0;
  const record=(name,ms)=>{if(!Number.isFinite(ms)||ms<0)return;let b=samples.get(name);if(!b){b={values:new Float64Array(capacity),count:0,next:0};samples.set(name,b);}b.values[b.next]=ms;b.next=(b.next+1)%capacity;b.count=Math.min(capacity,b.count+1);if(name==='workerCommit')workerUses++;};
  const frame=(now,phase)=>{if(lastFrame!==null&&lastPhase===phase&&now>=lastFrame)record('frameInterval',now-lastFrame);lastFrame=now;lastPhase=phase;};
  const pause=()=>{lastFrame=null;lastPhase=null;snapAt=null;};
  const markSnap=now=>{pause();snapAt=now;};
  const rendered=(now,phase)=>{if(phase==='live'&&snapAt!==null){record('snapToFirstDraw',now-snapAt);snapAt=null;}};
  const stats=name=>{let b=samples.get(name);if(!b?.count)return null;let a=Array.from(b.values.subarray(0,b.count)).sort((x,y)=>x-y),p=q=>a[Math.max(0,Math.ceil(q*a.length)-1)];return {n:a.length,p50:p(.5),p95:p(.95),max:a.at(-1),mean:a.reduce((n,x)=>n+x,0)/a.length,over20:a.filter(x=>x>20).length,over50:a.filter(x=>x>50).length};};
  const snapshot=()=>({frameInterval:stats('frameInterval'),draw:stats('draw'),simulation:stats('simulation'),workerCommit:stats('workerCommit'),physicsWait:stats('physicsWait'),snapToFirstDraw:stats('snapToFirstDraw'),workerUses});
  const reset=()=>{samples.clear();workerUses=0;pause();};
  return {record,frame,pause,markSnap,rendered,snapshot,reset};
 }
 if(typeof module!=='undefined')module.exports={createPerformanceMonitor};
 else scope.PGPerf=createPerformanceMonitor();
})(typeof window!=='undefined'?window:globalThis);
