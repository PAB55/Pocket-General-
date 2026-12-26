'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),W=require('../engine/simulation-worker'),T=require('../engine/engine2-timeline');
const html=fs.readFileSync(require.resolve('../index.html'),'utf8'),worker=fs.readFileSync(require.resolve('../engine/simulation-worker.js'),'utf8'),ref=require('./live_run_reference.cjs')(html,worker),route=new Function('const cl=(x,a,b)=>Math.max(a,Math.min(b,x));'+ref.get('routeFor')+';return routeFor;')();
const delta=(a,b)=>({x:(a.x-b.x)*60,z:(a.z-b.z)*60}),dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
let events=0,maxQBAccel=0,maxFirstJump=0;
for(const side of [-1,1])for(const depth of [3,4])for(const seed of [551701,551702,551703]){
 const x=T.demoInput(0,seed);x.s[0]='RPO SLANT';x.s[6][4][0]=[side*depth,-5];x.s[6]=x.s[6].map((a,i)=>{const [u,z]=a[0];return route(['slant','quickout','hitch','slant','check'][i],u,z,i===4?(u<0?-1:1):(u<0?1:-1),x.s[2],100-x.s[3],i)});
 Object.assign(x,{passStyle:'rpo',calledRun:null,extended:false,protectionChanged:true,aud:1,protection:{slide:0,extra:0}});
 const a=W.calculateSimulation(x),f=W.calculateSimulation(x,{kind:'render-timeline'}),q=i=>({x:f.positions[i*44],z:f.positions[i*44+1]});
 const qs=delta(q(1),q(0));assert(Math.hypot(qs.x,qs.z)<=.08,'QB starts from rest');
 for(let i=2;i<f.positions.length/44;i++){const v=delta(q(i),q(i-1)),old=delta(q(i-1),q(i-2));maxQBAccel=Math.max(maxQBAccel,dist(v,old)*60);}
 let handoffs=[];for(let tick=21;tick<=51&&tick/60<=a.limit;tick++)if(dist(q(tick),a.sim[tick].rx[4])<=1.25)handoffs.push(tick);
 assert(handoffs.length&&handoffs.includes(50),'real mesh and last-presented handoff retained');
 const ear=handoffs[0];assert(delta(a.sim[ear].rx[4],a.sim[ear-1].rx[4]).z>0,'back approaches mesh downhill');
 for(const tick of [ear,50]){
  const at=tick/60,e=W.calculateSimulation(x,{kind:'run',timeline:W.packSimulation(a),event:{i:-1,result:'HANDOFF',gain:0,score:0,end:at}});
  assert.equal(e.result,'HANDOFF');assert.equal(e.catchAt,at);assert.deepEqual(e.runFrames[0].rx[4],a.sim[tick].rx[4]);
  if(e.runFrames.length>1){const v=delta(e.runFrames[1].runner,e.runFrames[0].runner),old=delta(a.sim[tick].rx[4],a.sim[tick-1].rx[4]);const jump=dist(v,old);maxFirstJump=Math.max(maxFirstJump,jump);assert(jump<=13/60+1e-7,'run acceleration bounded across exchange');}
  events++;
 }
}
assert(maxQBAccel<=9.02,'bounded physical quarterback acceleration');
console.log({events,maxQBAccel,maxFirstJump,actualWorker:true,lateDecisionRetained:true});
