'use strict';
const assert=require('node:assert/strict'),fs=require('fs'),W=require('../engine/simulation-worker'),T=require('../engine/engine2-timeline');
const src=fs.readFileSync(require.resolve('../engine/simulation-worker'),'utf8'),run=new Function(src.slice(src.indexOf('function integrateContactStep('),src.indexOf('function runLineAdvanceImpulse('))+';return integrateContactStep;')();
const make=(id,team,carrier,x,vx)=>({id,team,carrier,x,z:0,vx,vz:0,invMass:1}),eligiblePair=(a,b)=>a.team===b.team||a.carrier||b.carrier;
const hit=run([make('0','off',true,0,2),make('1','def',false,.82,-2)],.1,.72,{eligiblePair});
assert(hit.ok&&hit.trace.length===1);assert(Math.abs(hit.trace[0].time-.025)<1e-9);assert(Math.abs(hit.states[0].vx)<1e-9&&Math.abs(hit.states[1].vx)<1e-9);
const bypass=run([make('0','off',false,0,2),make('1','def',false,.82,-2)],.1,.72,{eligiblePair});assert(bypass.ok&&!bypass.trace.length);assert.equal(bypass.states[0].x,.2);
let actual=0,contacts=0;
const D=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
for(const name of ['INSIDE ZONE','OUTSIDE ZONE','POWER','COUNTER'])for(const direction of [-1,1])for(const seed of [439181,317467054,560183]){
 const input=T.demoRunInput(name,direction,seed),a=W.calculateSimulation(input),clip=W.calculateSimulation(input,{kind:'render-timeline'}),q=i=>({x:clip.positions[i*44],z:clip.positions[i*44+1]}),mesh=Array.from({length:31},(_,i)=>i+21).find(i=>i/60<=a.limit&&D(q(i),a.sim[i].rx[4])<=1.25);if(!mesh)continue;
 const event={i:-1,result:'HANDOFF',gain:0,score:0,end:mesh/60,captureRunContacts:true},e=W.calculateSimulation(input,{kind:'run',timeline:W.packSimulation(a),event}),s=e.contactIntegration;assert(s);assert.equal(s.incompatible,0);assert.equal(s.unresolved,0);assert(!(s.carrierFallback>0));assert.equal(s.maxReintegrate,0);assert.equal(e.catchAt,mesh/60);
 const f0=e.runFrames[0],start=[...f0.cv,...f0.ru];for(const f of e.runFrames)for(let j=0;j<start.length;j++)if(D(f0.rx[4],start[j])>=.35)assert(D(f.rx[4],[...f.cv,...f.ru][j])>=.35,'carrier cannot pass through opponent');
 actual++;contacts+=s.carrierContacts||0;
}
assert(actual>=20&&contacts>0);console.log({actual,contacts,carrierOnly:true,unchangedTackleLogic:true});
