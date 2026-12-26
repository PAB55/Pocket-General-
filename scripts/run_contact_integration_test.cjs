'use strict';
const assert=require('node:assert/strict'),fs=require('fs'),W=require('../engine/simulation-worker'),T=require('../engine/engine2-timeline');
const source=fs.readFileSync(require.resolve('../engine/simulation-worker'),'utf8'),start=source.indexOf('function integrateContactStep('),end=source.indexOf('function runLineAdvanceImpulse(',start),run=new Function(source.slice(start,end)+';return integrateContactStep;')();
const P=(id,x,z,vx,vz,invMass=1)=>({id,x,z,vx,vz,invMass}),near=(a,b,tol=1e-8)=>assert(Math.abs(a-b)<=tol,`${a} != ${b}`);
function test(input,dt=.1){
 const out=run(input,dt);assert(out.ok,JSON.stringify(out));assert.deepEqual(out,run(input.slice().reverse(),dt));
 for(const p of out.states){const prev=input.find(a=>a.id===p.id);let x=prev.x,z=prev.z;for(const s of out.segments){const u=s.velocities.find(a=>a.id===p.id);x+=s.duration*u.vx;z+=s.duration*u.vz;}near(p.x,x);near(p.z,z);}
 for(const c of out.trace){assert(c.post>=-1e-9);near(Math.hypot(c.positions[0].x-c.positions[1].x,c.positions[0].z-c.positions[1].z),c.radius);assert(c.impulse>0);}
 if(input.every(p=>p.invMass>0)){for(const d of ['vx','vz'])near(input.reduce((s,p)=>s+p[d]/p.invMass,0),out.states.reduce((s,p)=>s+p[d]/p.invMass,0));const energy=p=>.5*(p.vx*p.vx+p.vz*p.vz)/p.invMass;assert(out.states.reduce((s,p)=>s+energy(p),0)<=input.reduce((s,p)=>s+energy(p),0)+1e-8);}
 for(let i=0;i<out.states.length;i++)for(let j=i+1;j<out.states.length;j++){const a=out.states[i],b=out.states[j],o=input.find(p=>p.id===a.id),q=input.find(p=>p.id===b.id);assert(Math.hypot(a.x-b.x,a.z-b.z)>=Math.min(.72,Math.hypot(o.x-q.x,o.z-q.z))-1e-8);}
 return out;
}
let a=test([P('a',0,0,2,0),P('b',3,0,0,0)]);near(a.states[0].x,.2);assert.equal(a.trace.length,0);
a=test([P('a',0,0,2,0),P('b',.82,0,-2,0)]);near(a.trace[0].time,.025);near(a.states[0].vx,0);near(a.states[1].vx,0);
a=test([P('a',0,0,2,1),P('b',.82,0,-2,1)]);near(a.states[0].vz,1);near(a.states[1].vz,1);
a=test([P('a',0,0,-1,0),P('b',.5,0,1,0)]);assert.equal(a.trace.length,0);
a=test([P('a',0,0,2,0),P('b',.5,0,-2,0)]);near(a.states[1].x-a.states[0].x,.5);
a=test([P('a',0,0,3,0),P('b',.82,0,0,0,0)]);near(a.states[1].x,.82);near(a.states[0].vx,0);
a=test([P('a',0,0,2,0),P('b',.82,0,0,0),P('c',1.64,0,-2,0)]);for(const p of a.states)near(p.vx,0);assert.equal(a.trace.length,2);
a=test([P('a',0,0,2,0),P('b',.72,0,0,0),P('c',1.44,0,0,0)],.1);for(const p of a.states)near(p.vx,2/3);
a=test([P('a',0,0,3,0),P('b',1,.4,0,0)],.2);assert(a.trace.length);assert(Math.abs(a.states[0].vz)>0);
assert.equal(run([P('a',0,0,1,0),P('b',0,0,-1,0)]).reason,'coincident initial bodies');
console.log('10 isolated contact cases: integrated path, physical impulse, order invariance, conservation, no forced separation');

let actual=0,impulses=0;
for(const concept of ['INSIDE ZONE','OUTSIDE ZONE','POWER','COUNTER'])for(const direction of [-1,1]){
 const input=T.demoRunInput(concept,direction,439181),a=W.calculateSimulation(input),clip=W.calculateSimulation(input,{kind:'render-timeline'}),q=i=>({x:clip.positions[i*44],z:clip.positions[i*44+1]}),mesh=Array.from({length:31},(_,i)=>i+21).find(i=>i/60<=a.limit&&Math.hypot(q(i).x-a.sim[i].rx[4].x,q(i).z-a.sim[i].rx[4].z)<=1.25);assert(mesh);
 const event={i:-1,result:'HANDOFF',gain:0,score:0,end:mesh/60},r=W.calculateSimulation(input,{kind:'run',timeline:W.packSimulation(a),event});
 const s=r.contactIntegration;assert(s&&s.calls>0);assert.equal(s.incompatible,0);assert.equal(s.unresolved,0);assert.equal(s.maxReintegrate,0);assert(r.runFrames.length>1);assert.equal(r.catchAt,mesh/60);actual++;impulses+=s.contacts;
}
assert(impulses>0);console.log({actual,impulses});
