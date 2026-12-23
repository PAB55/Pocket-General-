'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const root=path.join(__dirname,'..'),worker=fs.readFileSync(root+'/engine/simulation-worker.js','utf8'),browser=fs.readFileSync(root+'/index.html','utf8');
const extract=(s,n)=>{const a=s.indexOf('function '+n+'('),b=s.indexOf('\n}',a)+2;assert(a>=0&&b>a);return s.slice(a,b);};
const names=['rolloutDistance','rolloutBrakingDistance','rolloutArc'];
for(const n of names)assert.equal(extract(worker,n),extract(browser,n));
const model=new Function('const cl=(v,a,b)=>Math.max(a,Math.min(v,b));let scenarioInfo={smoothRollout:true};'+names.map(n=>extract(worker,n)).join('\n')+';return {rolloutArc,rolloutBrakingDistance};')();
let samples=0,peak=0;
for(const top of [5.4,7.2,8.5,9.5]){
 let before=null,velocity=null;const dt=1/120;
 for(let i=0;i<=600;i++){
  const now=model.rolloutArc(i*dt,top,true);assert(now.x>=0&&now.x<=15&&now.z>=-.78-1e-9&&now.z<=4);
  if(before){
   const v=[(now.x-before.x)/dt,(now.z-before.z)/dt];assert(v[0]>=-1e-9&&v[0]<=top*.94+1e-8);
   if(velocity){const a=Math.hypot(v[0]-velocity[0],v[1]-velocity[1])/dt;assert(a<31,a);peak=Math.max(peak,a);}
   velocity=v;
  }
  samples++;before=now;
 }
 assert.equal(before.x,15);assert.equal(before.z,4);
}
console.log({samples,peakAcceleration:peak,mirroredAndBounded:true,browserWorkerSourceParity:true});
