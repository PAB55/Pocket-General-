'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),root=path.resolve(__dirname,'..'),W=require(root+'/engine/simulation-worker');
const a=fs.readFileSync(root+'/index.html','utf8'),w=fs.readFileSync(root+'/engine/simulation-worker.js','utf8');
const get=s=>s.slice(s.indexOf('function clearDiscardArc('),s.indexOf('\n}',s.indexOf('function clearDiscardArc('))+2);
assert.equal(get(a),get(w),'browser/worker exact function');
const P=(x,z)=>({x,z}),dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),arc=new Function('P','dist',get(a)+';return clearDiscardArc')(P,dist);
const frame={ru:[P(0,-5),P(2,0)],cv:[P(15,15),P(-15,15)]};
assert.equal(arc(P(6.5,-4),50,frame),null);
assert.equal(arc(P(8,1),50,frame),null);
assert.equal(arc(P(8,-4),50,frame,true),null);
assert.equal(arc(P(8,-4),50,{...frame,ru:[P(8.3,-4)]}),null);
const p=arc(P(8,-4),50,frame);assert(p&&p.travel>=1.75);
assert(Math.abs(p.height(0)-2.15)<1e-9&&Math.abs(p.height(p.travel)-.1)<1e-9);
const mirror=arc(P(-8,-4),50,{ru:frame.ru.map(p=>P(-p.x,p.z)),cv:frame.cv.map(p=>P(-p.x,p.z))});
assert.equal(p.target.x,-mirror.target.x);assert.equal(p.target.z,mirror.target.z);assert.equal(p.travel,mirror.travel);
const lab=require('./diverse_physics_lab.cjs').createDiverseLab(a,W,require('./physics_self_play.cjs').createLab);
const covers=['Cover 1','Cover 2','Cover 3','Cover 4','Cover 0 blitz','Cover 2 Man'],n=192,dt=1/60;
let legal=0,qualified=0,held=0,late=0,early=0,geometry=0,earlyMin=Infinity;
for(let j=0;j<n;j++){
 let q=lab.scenario('clear-discard-gate-held-20261225:'+j,true);
 if(j%12===0){q.spot=3;q.need=Math.min(q.need,97);}else if(j%12===1){q.spot=98;q.need=Math.min(q.need,2);}
 const x=lab.input(q,covers[j%6]);x.difficulty=[.87,1,1.13][Math.floor(j/6)%3];x.protection.extra=Math.floor(j/18)%3;x.scenarioInfo.smoothRollout=true;
 const flat=W.calculateSimulation(x);
 for(const dir of [-1,1]){
  const ex=.55+(j%4)*.20;if(flat.limit<=ex)continue;
  const v={...x,extended:true,side:dir,ex,scenarioInfo:{...x.scenarioInfo,playerRollout:true}};
  const sim=W.calculateSimulation(v),branch=W.calculateSimulation(v,{kind:'render-timeline'}),stride=branch.entities.length*2;
  for(let k=Math.ceil(ex*60);k*dt<branch.limit;k+=3){
   const x=branch.positions[k*stride],z=branch.positions[k*stride+1];if(Math.abs(x)<=6.5)continue;
   legal++;const p=arc(P(x,z),100-q.spot,sim.sim[k]);if(!p){held++;continue;}qualified++;
   // Stress both exact geometry and worst bounded aim miss. Only nominal is shipped; offsets remain test-only.
   const dx=p.target.x-x,dz=p.target.z-z,len=Math.hypot(dx,dz);
   for(const shift of [-4.15,0,4.15]){
    const tx=p.target.x+shift*dz/len,tz=p.target.z-shift*dx/len;
    assert(Math.abs(tx)>80/3&&tz>0&&z+(tz-z)*(80/3-Math.abs(x))/(Math.abs(tx)-Math.abs(x))>=0);
    geometry++;let e=false,l=false;
    for(let tick=1;tick*dt<p.travel;tick++){
     const u=tick*dt,h=p.height(u),bx=x+(tx-x)*u/p.travel,bz=z+(tz-z)*u/p.travel;
     if(h<.35||h>3.05||Math.abs(bx)>=80/3)continue;
     const f=sim.sim[Math.min(sim.sim.length-1,k+tick)];
     for(const [actors,reach] of [[f.ru,.85],[f.cv,1.05]])for(const d of actors){const gap=Math.hypot(bx-d.x,bz-d.z);if(u<=.14)earlyMin=Math.min(earlyMin,gap-reach);if(gap<=reach){if(u<=.14)e=true;else l=true;}}
    }
    early+=Number(e);late+=Number(l);
   }
  }
 }
}
assert(qualified>1000&&held>0);assert.equal(early+late,0);
console.log(JSON.stringify({scope:'192 novel synthetic held scenarios, supported defense difficulty/protection, both roll directions, actual modeled release and raw actor trajectory, nominal plus bounded aim offsets (no new random draw). No real NFL tracking/calibration.',legal,qualified,held,geometry,early,late,earlyMin},null,2));
