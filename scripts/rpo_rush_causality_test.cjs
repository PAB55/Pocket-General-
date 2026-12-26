'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),W=require('../engine/simulation-worker'),T=require('../engine/engine2-timeline');
const html=fs.readFileSync(require.resolve('../index.html'),'utf8'),src=fs.readFileSync(require.resolve('../engine/simulation-worker.js'),'utf8'),ref=require('./live_run_reference.cjs')(html,src),route=new Function('const cl=(x,a,b)=>Math.max(a,Math.min(b,x));'+ref.get('routeFor')+';return routeFor;')();
const marker='target=P(cl(b.x+plan.cut*(plan.edge?.85:.50),-15,15),Math.max(target.z,b.z+.15));',end=' buildSim();\n return {sim,limit,contactTime,contactRusher};\n}';
assert.equal(src.split(marker).length,2);assert.equal(src.split(end).length,2);
const run=new Function(src.replace('let sim=[],limit=MAX_LIVE','let evidence=[];let sim=[],limit=MAX_LIVE').replace(marker,marker+'evidence.push({j,i,k,observedTick,earlier,lag,z:b.z,before:prior.ol[k].z,initial:sim[0].ol[k].z,gap:dist(b,r),engaged:!!engaged});').replace(end,' buildSim();\n return {sim,limit,contactTime,contactRusher,evidence};\n}')+'\nreturn calculateSimulation;')();
let cases=0,cues=0;
for(const side of [-1,1])for(const depth of [3,4])for(const seed of [551701,551702,551703]){
 const x=T.demoInput(0,seed);x.s[0]='RPO SLANT';x.s[6][4][0]=[side*depth,-5];x.s[6]=x.s[6].map((a,i)=>{const [u,z]=a[0];return route(['slant','quickout','hitch','slant','check'][i],u,z,i===4?(u<0?-1:1):(u<0?1:-1),x.s[2],100-x.s[3],i)});
 Object.assign(x,{passStyle:'rpo',calledRun:null,extended:false,protectionChanged:true,aud:1,protection:{slide:0,extra:0}});
 const a=run(x),pure=W.calculateSimulation(x),standard=W.calculateSimulation({...x,passStyle:'standard'});
 assert.deepEqual(a.sim,pure.sim);assert.equal(a.limit,pure.limit);assert.deepEqual(a.sim[1].ru,standard.sim[1].ru,'no hidden play-call reaction');
 assert(a.evidence.length>0,'assigned block read actually exercised');
 for(const p of a.evidence){assert(p.engaged&&p.k>=0&&p.k<5&&p.observedTick<p.j&&p.earlier<p.observedTick&&p.z>p.before&&p.z>p.initial&&p.gap<1.75);cues++;}
 cases++;
}
console.log({cases,cues,observedContactOnly:true,firstTickEqual:true});
