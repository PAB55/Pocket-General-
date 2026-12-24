'use strict';
const assert=require('assert/strict'),fs=require('fs'),path=require('path');
const {createDiverseLab}=require('./diverse_physics_lab.cjs'),{createLab}=require('./physics_self_play.cjs');
const root=path.join(__dirname,'..'),W=require('../engine/simulation-worker');
const source=fs.readFileSync(root+'/index.html','utf8');
const worker=fs.readFileSync(root+'/engine/simulation-worker.js','utf8');
const extract=(s,n)=>s.match(new RegExp('^function '+n+'\\([^]*?^\\}','m'))[0];
for(const f of ['qpos','baseQB','rolloutBrakingDistance'])assert.equal(extract(source,f),extract(worker,f));
const L=createDiverseLab(source,W,createLab);
let highBefore=0,highAfter=0,peak=0,triggered=0,controls=0,n=0;
const covers=['Cover 1','Cover 2','Cover 3','Cover 4','Cover 0 blitz','Cover 2 Man'];
for(let i=0;i<24;i++){
 const q=L.scenario('step-up-default-regression:'+i,true),v=L.input(q,covers[i%6]);
 for(const side of [0,-1,1]){
  const a=structuredClone(v),b=structuredClone(v);for(const x of [a,b]){x.extended=true;x.ex=.35+.27*(i%5);x.side=side;if(side){x.scenarioInfo.playerRollout=true;x.scenarioInfo.smoothRollout=true;}}
  b.scenarioInfo.smoothStepUp=true;
  const job={kind:'render-timeline'},p=W.calculateSimulation(a,job),r=W.calculateSimulation(b,job);
  if(side!==0){assert.deepEqual(p,r);controls++;continue;}
  const row=(data,k)=>data.positions[k*44+1],exTick=Math.ceil(a.ex*60);
  for(let k=0;k<=Math.floor(a.ex*60);k++)assert.equal(row(p,k),row(r,k));
  for(const [s,isNew] of [[p,false],[r,true]])for(let k=Math.max(2,exTick);k<Math.min(s.positions.length/44,s.limit*60);k++){
   const acc=3600*Math.abs(row(s,k)-2*row(s,k-1)+row(s,k-2));
   if(isNew){n++;peak=Math.max(peak,acc);highAfter+=acc>60;assert(row(s,k)<=-.75+1e-6);}
   else highBefore+=acc>60;
  }
  if(p.limit!==r.limit)triggered++;
 }
}
assert(highBefore>0);assert.equal(highAfter,0);assert(peak<11);
console.log({highBefore,highAfter,peak,n,controls,changedContactDeadline:triggered,scope:'Manual model step-up only, fixed trajectory test; not positional NFL validation'});
