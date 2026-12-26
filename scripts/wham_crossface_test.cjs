'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),W=require('../engine/simulation-worker'),fixture=require('../data/diagnostics/wham-crossface-v1.json'),html=fs.readFileSync(require.resolve('../index.html'),'utf8'),worker=fs.readFileSync(require.resolve('../engine/simulation-worker'),'utf8'),ref=require('./live_run_reference.cjs')(html,worker);
const route=new Function('const cl=(x,a,b)=>Math.max(a,Math.min(b,x));'+ref.get('routeFor')+';return routeFor;')();
const D=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
let n=0,maxGap=0,maxStep=0;
for(const c of fixture.cases){
 const x={...structuredClone(c.input),passStyle:'rpo',calledRun:{name:'WHAM',dir:c.dir,gap:1,width:1.5,read:.74,stretch:0,scheme:'split'},aud:c.input.aud+1,hot:{},protection:{slide:0,extra:0},protectionChanged:true,extended:false,eyes:[],motionLog:[]};
 x.s[0]='RPO SLANT';x.s[6]=x.s[6].map((a,i)=>{const[u,z]=a[0];return route(['slant','quickout','hitch','slant','check'][i],u,z,i===4?(u<0?-1:1):(u<0?1:-1),x.s[2],100-x.s[3],i)});
 const sim=W.calculateSimulation(x),main=ref.liveReference(x),clip=W.calculateSimulation(x,{kind:'render-timeline'}),q=k=>({x:clip.positions[k*44],z:clip.positions[k*44+1]});
 assert.deepEqual(sim.sim,main.sim);assert.equal(sim.limit,main.limit);
 const k=Array.from({length:31},(_,i)=>i+21).find(i=>i/60<=sim.limit&&D(q(i),sim.sim[i].rx[4])<=1.25);
 assert.equal(k/60,c.expected.mesh);maxGap=Math.max(maxGap,D(q(k),sim.sim[k].rx[4]));
 const event={i:-1,result:'HANDOFF',gain:0,score:0,end:k/60,captureRunContacts:true},r=W.calculateSimulation(x,{kind:'run',timeline:W.packSimulation(sim),event}),m=main.runAfterCatch({...event});
 assert.deepEqual(r,m);assert.equal(r.catchAt,c.expected.mesh);assert.equal(r.gain,c.expected.gain);assert.equal(r.deadReason,c.expected.reason);assert.deepEqual(r.runFrames[0].runner,sim.sim[k].rx[4]);
 const t=W.calculateSimulation(x,{kind:'render-run-timeline'}),bad=new Set(),p=(f,i)=>({x:t.positions[f*44+2*i],z:t.positions[f*44+2*i+1]});
 for(let f=0;f<t.positions.length/44;f++)for(let i=0;i<22;i++){assert(Number.isFinite(p(f,i).x)&&Number.isFinite(p(f,i).z));if(f)maxStep=Math.max(maxStep,D(p(f,i),p(f-1,i)));for(let j=i+1;j<22;j++)if(D(p(f,i),p(f,j))<.35&&D(p(0,i),p(0,j))>=.35)bad.add(i+':'+j);}
 assert.deepEqual([...bad],c.expected.candidateBad);n++;
}
assert.equal(n,4);assert(maxGap<=1.25);assert(maxStep<.20);
console.log({cases:n,maxGap,maxStep,browserKernelExact:true,physicalReachAndContact:true});
