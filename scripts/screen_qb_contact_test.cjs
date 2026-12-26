'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),W=require('../engine/simulation-worker'),fixture=require('../data/diagnostics/screen-contact-v1.json'),html=fs.readFileSync(require.resolve('../index.html'),'utf8'),worker=fs.readFileSync(require.resolve('../engine/simulation-worker'),'utf8'),ref=require('./live_run_reference.cjs')(html,worker),route=new Function('const cl=(x,a,b)=>Math.max(a,Math.min(b,x));'+ref.get('routeFor')+';return routeFor;')();
let checks=0,removed=0,peak=0;
for(const c of fixture.cases)for(const f of c.cases){
 const x={...structuredClone(c.input),passStyle:'screen',calledRun:null,aud:c.input.aud+1,hot:{},protection:{slide:0,extra:0},protectionChanged:true,extended:!!f.side,ex:f.side?.45:0,side:f.side,eyes:[],motionLog:[],scenarioInfo:{...c.input.scenarioInfo,playerRollout:true,smoothRollout:true}};
 x.s[0]='RB SCREEN';x.s[6]=x.s[6].map((a,i)=>{const[u,z]=a[0];return route(['go','hitch','hitch','go','screen'][i],u,z,i===4?(u<0?-1:1):(u<0?1:-1),x.s[2],100-x.s[3],i)});
 const raw=W.calculateSimulation(x),local=ref.liveReference(x);assert.deepEqual(raw.sim,local.sim);
 const v=W.calculateSimulation(x,{kind:'render-timeline'}),n=v.positions.length/44,p=(t,i)=>[v.positions[t*44+i*2],v.positions[t*44+i*2+1]],gap=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]),bad=new Set();
 assert(gap(p(1,0),p(0,0))*60<.076);
 for(let k=0;k<n;k++){if(!f.side||k<=27){const a=local.qb(k/60),b=local.qb(Math.max(0,k-1)/60);if(k>1){const c=local.qb((k-2)/60),acc=Math.hypot(a.x-2*b.x+c.x,a.z-2*b.z+c.z)*3600;peak=Math.max(peak,acc);assert(acc<=9.00001);}}for(let i=0;i<22;i++){assert(p(k,i).every(Number.isFinite));for(let j=i+1;j<22;j++)if(gap(p(0,i),p(0,j))>=.35&&gap(p(k,i),p(k,j))<.35)bad.add(i+':'+j);}}
 assert.deepEqual([...bad],f.candidatePairs);assert([...bad].every(k=>f.baselinePairs.includes(k)));removed+=f.baselinePairs.length-bad.size;checks++;
}
assert.equal(checks,18);assert(removed>0);console.log({checks,removed,peak,browserWorkerExact:true,noNewSevereBodyGroups:true});
