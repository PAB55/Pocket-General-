'use strict';
// Prospective geometry shadow only: test release uncertainty against observed defender positions, not future.
// No change to the production arc, no RNG, no claim of real NFL contact accuracy.
const fs=require('node:fs'),path=require('node:path'),root=path.resolve(__dirname,'..'),W=require(root+'/engine/simulation-worker'),assert=require('node:assert/strict');
const text=fs.readFileSync(root+'/index.html','utf8'),previous=fs.readFileSync(path.resolve(process.argv[2], 'index.html'),'utf8'),worker=fs.readFileSync(root+'/engine/simulation-worker.js','utf8');
const take=t=>t.slice(t.indexOf('function clearDiscardArc('),t.indexOf('\n}',t.indexOf('function clearDiscardArc('))+2);
const P=(x,z)=>({x,z}),dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
assert.equal(take(text),take(worker));
const old=new Function('P','dist',take(previous)+';return clearDiscardArc')(P,dist),current=new Function('P','dist',take(text)+';return clearDiscardArc')(P,dist);
const lab=require('./diverse_physics_lab.cjs').createDiverseLab(text,W,require('./physics_self_play.cjs').createLab);
const covers=['Cover 1','Cover 2','Cover 3','Cover 4','Cover 0 blitz','Cover 2 Man'],n=192,dt=1/60;
const tally={};const cls=(k)=>tally[k]??={legal:0,unchanged:0,added:0,lost:0,held:0,actualContact:0,lostNominalContact:0,lostEnvelopeContact:0,nominalChecks:0,continuousChecks:0,minMargin:null,rejectReasons:{},lostExamples:[],addedRawMin:null};
const seeds=['discard-envelope-union-fresh-20261225:'];
// Runtime analysis uses no future positions; raw future positions are used only for held-out evaluation.
// The exact distance to a continuous perpendicular aim segment at each tick, clipped inside the sideline.
function contactEnvelope(v,sim,k,arc,from,shift=4.15){
 const dx=arc.target.x-from.x,dz=arc.target.z-from.z,len=Math.hypot(dx,dz),nx=dz/len,nz=-dx/len;let any=false,min=Infinity;
 for(let tick=1;tick*dt<arc.travel;tick++){
  const u=tick*dt,h=arc.height(u),bx=from.x+dx*u/arc.travel,bz=from.z+dz*u/arc.travel,span=shift*u/arc.travel;
  if(h<.35||h>3.05)continue;
  let lo=-span,hi=span;
  if(Math.abs(nx)<1e-10){if(Math.abs(bx)>=80/3)continue;}else{const a=(-80/3-bx)/nx,b=(80/3-bx)/nx;lo=Math.max(lo,Math.min(a,b));hi=Math.min(hi,Math.max(a,b));if(hi<lo)continue;}
  const f=sim.sim[Math.min(sim.sim.length-1,k+tick)];
  for(const [actors,reach] of [[f.ru,.85],[f.cv,1.05]])for(const p of actors){const t=Math.max(lo,Math.min(hi,(p.x-bx)*nx+(p.z-bz)*nz));const gap=Math.hypot(p.x-bx-nx*t,p.z-bz-nz*t)-reach;min=Math.min(min,gap);if(gap<=0)any=true;}
 }
 return {any,min};
}
for(const seed of seeds)for(let j=0;j<n;j++){
 let q=lab.scenario(seed+j,true);
 if(j%12===0){q.spot=3;q.need=Math.min(q.need,97);}else if(j%12===1){q.spot=98;q.need=Math.min(q.need,2);}
 const x=lab.input(q,covers[j%6]);x.difficulty=[.87,1,1.13][Math.floor(j/6)%3];x.protection.extra=Math.floor(j/18)%3;x.scenarioInfo.smoothRollout=true;
 const flat=W.calculateSimulation(x),r=cls(seed);
 for(const dir of [-1,1]){
  const ex=.55+(j%4)*.20;if(flat.limit<=ex)continue;
  const v={...x,extended:true,side:dir,ex,scenarioInfo:{...x.scenarioInfo,playerRollout:true}};
  const sim=W.calculateSimulation(v),branch=W.calculateSimulation(v,{kind:'render-timeline'}),stride=branch.entities.length*2;
  for(let k=Math.ceil(ex*60);k*dt<branch.limit;k+=3){
   const px=branch.positions[k*stride],pz=branch.positions[k*stride+1];if(Math.abs(px)<=6.5)continue;
   const from=P(px,pz),f=sim.sim[k],a=old(from,100-q.spot,f),b=current(from,100-q.spot,f),gap=Math.min(...f.ru.concat(f.cv).map(o=>dist(o,from)));
   r.legal++;
   assert(!a||b,'Previously qualified trajectory must remain visible');
   if(!b){if(!a)r.held++;continue;}
   if(a){r.unchanged++;assert.deepEqual(a.target,b.target);assert.equal(a.travel,b.travel);assert.equal(b.discardEnvelope,undefined);}else{assert.equal(b.discardEnvelope,true);r.added++;r.addedRawMin=Math.min(r.addedRawMin??Infinity,gap);}
   const full=contactEnvelope(v,sim,k,b,from);r.continuousChecks++;r.actualContact+=Number(full.any);
   if(Number.isFinite(full.min))r.minMargin=Math.min(r.minMargin??Infinity,full.min);
  }
 }
}
for(const r of Object.values(tally)){assert.equal(r.legal,r.unchanged+r.added+r.lost+r.held);assert(r.added>100);assert.equal(r.actualContact,0);assert.equal(r.lost,0);}
console.log(JSON.stringify({scope:'192 fresh separate held scenarios, old nominal pass paths preserved plus continuous observed release corridor for additional qualification; audit checks actual continuous aim segment at each raw actor tick. No future input to release qualification; not real NFL tracking.',tally},null,2));
