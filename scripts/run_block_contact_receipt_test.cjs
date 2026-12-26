'use strict';
const fs=require('fs'),assert=require('assert/strict'),W=require('../engine/simulation-worker'),fixture=require('../data/diagnostics/run-block-contact-v2.json'),html=fs.readFileSync(require.resolve('../index.html'),'utf8'),src=fs.readFileSync(require.resolve('../engine/simulation-worker'),'utf8'),ref=require('./live_run_reference.cjs')(html,src);
const {route,lane}=new Function('const cl=(x,a,b)=>Math.max(a,Math.min(b,x));'+ref.get('routeFor')+'\n'+ref.get('lane')+';return {route:routeFor,lane};')();
const call={'INSIDE ZONE':{gap:2.1,width:2.7,read:.75,stretch:0,scheme:'zone'},'POWER READ':{gap:4.1,width:2,read:.85,stretch:0,scheme:'pull',option:true}};
const D=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),DT=1/60;
for(const c of fixture.cases){
 const x={...structuredClone(c.input),passStyle:'rpo',calledRun:{name:c.name,dir:c.dir,...call[c.name]},aud:c.input.aud+1,hot:{},protection:{slide:0,extra:0},protectionChanged:true,extended:false,eyes:[],motionLog:[]};x.s[0]='RPO SLANT';x.s[6]=x.s[6].map((a,i)=>{const[u,z]=a[0];return route(['slant','quickout','hitch','slant','check'][i],u,z,i===4?(u<0?-1:1):(u<0?1:-1),x.s[2],100-x.s[3],i);});
 const sim=W.calculateSimulation(x),clip=W.calculateSimulation(x,{kind:'render-timeline'}),q=i=>({x:clip.positions[i*44],z:clip.positions[i*44+1]}),j=Array.from({length:31},(_,i)=>i+21).find(i=>i/60<=sim.limit&&D(q(i),sim.sim[i].rx[4])<=1.25);assert(j);
 if(x.calledRun.option){const rush=sim.sim[0].ru,dir=c.dir;x.calledRun.readEdge=rush.reduce((best,p,i)=>-dir*p.x>-dir*rush[best].x?i:best,0);if(c.keep)x.calledRun={...x.calledRun,qb:true,dir:-dir,gap:Math.max(5,x.calledRun.gap),stretch:1,edge:8};}
 const e=W.calculateSimulation(x,{kind:'run',timeline:W.packSimulation(sim),event:{i:-1,result:c.keep?'QB RUN':'HANDOFF',gain:0,score:0,end:j/60,optionDecision:x.calledRun.option?(c.keep?'KEEP':'GIVE'):null,captureRunContacts:true}});
 assert.equal(e.gain,c.expected.gain);assert.equal(e.runBlockSamples.length,c.expected.physicalRows);
 const m=new Map();for(let k=0;k<e.runContactFrames.length;k++){
  const f=e.runFrames[k],p=f.runner;if(p.z>3||k*DT>2.5)continue;
  const off=f.rx.concat(f.ol),def=f.cv.concat(f.ru);
  for(const [i,j] of e.runContactFrames[k]){
   if((!c.keep&&i===4)||i<5&&i!==2||D(def[j],p)>9)continue;
   assert(D(off[i],def[j])<1.7+1e-8);
   const key=i+':'+j,r=m.get(key)||{contact:0,control:0,pullDistance:0};
   r.contact+=DT;if(D(off[i],p)<D(def[j],p)&&lane(off[i],p,def[j])<1.25)r.control+=DT;
   if(i>=5)r.pullDistance=Math.max(r.pullDistance,Math.max(0,(off[i].x-e.runFrames[0].ol[i-5].x)*x.calledRun.dir));
   m.set(key,r);
  }
 }
 const kept=[...m].filter(([,r])=>r.contact>=.25);assert.equal(kept.length,e.runBlockSamples.length);
 for(const r of e.runBlockSamples){const expected=m.get(r.blocker+':'+r.defender);assert(expected);for(const k of ['contact','control','pullDistance'])assert(Math.abs(r[k]-expected[k])<1e-8,k);assert(r.help>=0&&r.help<=r.contact+1e-8);}
}
console.log('Two actual modeled roster replays: contact sample duration and control match recorded physical engagement; ordinary and QB option outcomes unchanged.');
