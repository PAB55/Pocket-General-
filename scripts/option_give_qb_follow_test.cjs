'use strict';
// Controlled untracked handoff fixtures; verify actual browser/worker motion,
// not measured NFL biomechanics or a change in possession/outcome.
const fs=require('node:fs'),assert=require('node:assert/strict'),W=require('../engine/simulation-worker'),T=require('../engine/engine2-timeline');
const html=fs.readFileSync(require.resolve('../index.html'),'utf8'),worker=fs.readFileSync(require.resolve('../engine/simulation-worker.js'),'utf8'),ref=require('./live_run_reference.cjs')(html,worker),route=new Function('const cl=(x,a,b)=>Math.max(a,Math.min(b,x));'+ref.get('routeFor')+';return routeFor;')();
const {runConcepts}=require('./controlled_run_fixture.cjs'),dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
let checked=0,rows=0,continued=0;
for(const name of ['ZONE READ','POWER READ'])for(const side of [-1,1])for(const seed of [551701,551702,551703]){
 const x=T.demoInput(0,seed);x.s[0]='RPO SLANT';x.s[6][4][0]=[side*3,-5];x.s[6]=x.s[6].map((a,i)=>{const [u,z]=a[0];return route(['slant','quickout','hitch','slant','check'][i],u,z,i===4?(u<0?-1:1):(u<0?1:-1),x.s[2],100-x.s[3],i)});
 Object.assign(x,{passStyle:'rpo',calledRun:{name,...runConcepts[name],dir:side},extended:false,protectionChanged:true,aud:1,protection:{slide:0,extra:0}});
 const preliminary=W.calculateSimulation(x),ru=preliminary.sim[0].ru;x.calledRun.readEdge=ru.reduce((best,p,i)=>-side*p.x>-side*ru[best].x?i:best,0);
 const a=W.calculateSimulation(x),l=ref.liveReference(x),f=W.calculateSimulation(x,{kind:'render-timeline'}),q=i=>({x:f.positions[i*44],z:f.positions[i*44+1]});
 const tick=Array.from({length:31},(_,i)=>i+21).find(i=>i/60<=a.limit&&dist(q(i),a.sim[i].rx[4])<=1.25);
 if(tick==null)continue;
 const at=tick/60,event={i:-1,result:'HANDOFF',gain:0,score:0,end:at,optionDecision:'GIVE'},e=W.calculateSimulation(x,{kind:'run',timeline:W.packSimulation(a),event});
 assert.deepEqual(l.runAfterCatch({...event}),e);assert.equal(e.catchAt,at);
 const origin=l.qb(at),previous=l.qb(at-1/60),vx=(origin.x-previous.x)*60,vz=(origin.z-previous.z)*60,v=Math.hypot(vx,vz);assert(v>0);
 for(let k=0;k<e.runFrames.length;k++){const t=Math.min(k/60,v/9),d=t*(1-4.5*t/v),expected={x:origin.x+vx*d,z:origin.z+vz*d};assert(dist(e.runFrames[k].qb,expected)<1e-8);rows++;}
 if(e.runFrames.length>1&&dist(e.runFrames[1].qb,e.runFrames[0].qb)>1e-6)continued++;
 const silent=W.calculateSimulation(x,{kind:'run',timeline:W.packSimulation(a),event:{i:-1,result:'HANDOFF',gain:0,score:0,end:at}});assert(silent.runFrames.every(f=>!f.qb));
 checked++;
}
assert(checked===12&&continued===checked);console.log({checked,rows,continued,actualBrowserWorker:true,receiptOnly:true});
