/* Opt-in, fixed-size matched replay report. No storage or network. */
(function(root){
'use strict';
const SIZES=[2,1.75], SEGMENTS=['dropback','flight','after-catch','run','transition'];
function order(reverse=false){
 const [a,b]=reverse?[SIZES[1],SIZES[0]]:SIZES;
 return [a,b,b,a];
}
function describe(values){
 if(!values.length)return {n:0,p50:null,p95:null,max:null,over50:0};
 const a=values.slice().sort((x,y)=>x-y);
 const at=p=>a[Math.max(0,Math.ceil(p*a.length)-1)];
 return {n:a.length,p50:at(.50),p95:at(.95),max:a[a.length-1],over50:a.filter(v=>v>50).length};
}
function segment(event,t){
 if(event.i>=0&&Number.isFinite(event.release)){
  if(t<event.release)return 'dropback';
  if(event.runFrames&&t>=event.catchAt)return 'after-catch';
  return 'flight';
 }
 if(event.runFrames&&t>=event.catchAt)return 'run';
 return 'dropback';
}
function summary(trials){
 if(trials.length!==4)return {valid:false,reason:'The four replay passes did not finish.'};
 const counts=SIZES.map(size=>trials.filter(t=>t.size===size).length);
 if(counts.some(n=>n!==2))return {valid:false,reason:'Both buffer sizes need two replay passes.'};
 const {backend,width,height}=trials[0];
 const baseline=p=>trials.filter(t=>t.size===p);
 const signature=t=>[t.width,t.height].join('×');
 if(!backend||width<1||height<1||trials.some(t=>t.mixed||t.backend!==backend)||SIZES.some(p=>baseline(p).some((t,_,a)=>signature(t)!==signature(a[0]))))
  return {valid:false,reason:'Renderer or backing-buffer size changed during the comparison.'};
 if(signature(baseline(SIZES[0])[0])===signature(baseline(SIZES[1])[0]))
  return {valid:false,reason:'This device did not produce two distinct buffers.'};
 return {valid:true,backend,arms:SIZES.map(size=>{
  const runs=baseline(size);
  const metrics=key=>describe(runs.flatMap(t=>t[key]));
  return {size,pixels:signature(runs[0]),passes:runs.map(t=>({firstFrame:t.firstFrame,intervals:describe(t.intervals)})),intervals:metrics('intervals'),draw:metrics('draw'),
   segments:Object.fromEntries(SEGMENTS.map(k=>[k,describe(runs.flatMap(t=>t.segments[k]??[]))]))};
 })};
}
const api={SIZES,order,describe,segment,summary};
if(typeof module==='object'&&module.exports)module.exports=api;else root.PGFixedPacing=Object.freeze(api);
})(globalThis);
