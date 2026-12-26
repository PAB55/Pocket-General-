'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),W=require('../engine/simulation-worker'),T=require('../engine/engine2-timeline');
const html=fs.readFileSync(require.resolve('../index.html'),'utf8'),worker=fs.readFileSync(require.resolve('../engine/simulation-worker.js'),'utf8'),ref=require('./live_run_reference.cjs')(html,worker),route=new Function('const cl=(x,a,b)=>Math.max(a,Math.min(b,x));'+ref.get('routeFor')+';return routeFor;')();
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
let checked=0,rows=0,continued=0;
for(const side of [-1,1])for(const depth of [3,4])for(const seed of [551701,551702,551703]){
 const x=T.demoInput(0,seed);x.s[0]='RPO SLANT';x.s[6][4][0]=[side*depth,-5];x.s[6]=x.s[6].map((a,i)=>{const [u,z]=a[0];return route(['slant','quickout','hitch','slant','check'][i],u,z,i===4?(u<0?-1:1):(u<0?1:-1),x.s[2],100-x.s[3],i)});
 Object.assign(x,{passStyle:'rpo',calledRun:null,extended:false,protectionChanged:true,aud:1,protection:{slide:0,extra:0}});
 const a=W.calculateSimulation(x),f=W.calculateSimulation(x,{kind:'render-timeline'}),q=i=>({x:f.positions[i*44],z:f.positions[i*44+1]});
 const mesh=[];for(let tick=21;tick<=51&&tick/60<=a.limit;tick++)if(dist(q(tick),a.sim[tick].rx[4])<=1.25)mesh.push(tick);
 assert(mesh.length&&mesh.includes(50));
 for(const tick of [mesh[0],50]){
  const at=tick/60,e=W.calculateSimulation(x,{kind:'run',timeline:W.packSimulation(a),event:{i:-1,result:'HANDOFF',gain:0,score:0,end:at}});
  assert.equal(e.result,'HANDOFF');assert.equal(e.catchAt,at);assert.deepEqual(e.runFrames[0].runner,a.sim[tick].rx[4]);
  for(let k=0;k<e.runFrames.length;k++){
   const row=e.runFrames[k];assert(row.qb&&Number.isFinite(row.qb.x)&&Number.isFinite(row.qb.z));rows++;
   // Exact analytic path sampled by the renderer-neutral worker; its replay
   // export is Float32, so compare with the appropriate storage tolerance.
   if(tick+k<Math.floor(a.limit*60))assert(dist(row.qb,q(tick+k))<1e-5);
  }
  if(e.runFrames.length>1&&dist(e.runFrames[1].qb,e.runFrames[0].qb)>1e-6)continued++;
  checked++;
 }
}
assert(continued>=12,'early exchanges no longer freeze quarterback movement');
console.log({checked,rows,continued,actualWorker:true,receiptOnly:true});
