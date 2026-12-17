'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const {broadcastWindow}=require('../engine/engine2-live-preview');
const ui=fs.readFileSync(require.resolve('../index.html'),'utf8');
const start=ui.indexOf('function smoothWindow('),end=ui.indexOf('\n',start);
const old=new Function('cameraWindow','mix',ui.slice(start,end)+';return smoothWindow;')((_los,z)=>z,(a,b,u)=>a+(b-a)*u);
const home=-13,cap=40,dt=1/60;
const clip=z=>Math.max(home,Math.min(cap,home+z));
const early=t=>clip((t-1)*32);
const short=_=>home;
const stops=t=>clip(Math.min(11,Math.max(0,(t-1)*32)));
const timeGrid=Array.from({length:214},(_,i)=>i*dt);
const sample=(render,signal)=>timeGrid.map(t=>render(t,signal));
const baseline=(t,signal)=>old(25,t,signal),next=(t,signal)=>broadcastWindow(t,home,signal);
const reference=sample(baseline,early),candidate=sample(next,early);
const maxStepAcceleration=a=>Math.max(...a.slice(2).map((v,i)=>Math.abs(v-2*a[i+1]+a[i])));
assert(maxStepAcceleration(candidate)<maxStepAcceleration(reference)*.80);
assert.deepEqual(sample(next,short),sample(baseline,short),'The pocket stays fixed');
assert(Math.abs(candidate.at(-1)-reference.at(-1))<1e-8,'Far viewport bounds are unchanged');
assert(candidate.every((x,i)=>x>=home-1e-8&&x<=cap+1e-8),'No premature move or pan beyond field');
assert(sample(next,stops).every((x,i,a)=>i===0||x>=a[i-1]-1e-8),'No overshoot on catch');
for(const t of [0,1.04,1.5,2.1,3.5]){
 const same=next(t,x=>{assert(x<=t+1e-9,'No reading a future frame');return early(x);});
 assert.equal(same,next(t,early),'No dependence on refresh or seek history');
}
console.log({frames:timeGrid.length,baselinePeakStepAcceleration:maxStepAcceleration(reference),candidatePeakStepAcceleration:maxStepAcceleration(candidate),pocketParity:true,causal:true});
