'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'..','engine','engine2-lab.js'),'utf8');
let count=0;
function check(v){assert(v);count++}
function harness(){
 let id=0,now=0,painted=0,workers=[],timers=new Map(),intervals=new Map(),frames=new Map(),events={},docEvents={},nodes={};
 const node=k=>nodes[k]??=( {value:k==='renderer'?'canvas':k==='camera'?'wide':k==='movement'?'0':'0',hidden:false,disabled:true,width:840,height:840,getContext:()=>({setTransform(){}})} );
 const timeline={limit:2,spot:40,createPose:()=>new Float32Array(44),possessionAt:()=> 'qb'};
 class Worker{constructor(){workers.push(this);this.dead=false}postMessage(m){this.message=m}terminate(){this.dead=true}}
 const win={PGEngine2:{demoInput:()=>({}),createTimeline:r=>{if(!r)throw Error('bad receipt');return timeline}},PGEngine2Scene:{cameraFor:()=>({}),paintField(){},yardLabels:()=>[],paintPlayers(){painted++},sampleMotion(){}},PGEngine2Motion:{buildMotionTrack:()=>({createPose:()=>new Float32Array(176),sampleInto(){}})},addEventListener:(k,f)=>events[k]=f,setInterval:(f,ms)=>{check(ms===60);intervals.set(++id,f);return id},clearInterval:i=>intervals.delete(i)};
 const doc={getElementById:node,addEventListener:(k,f)=>docEvents[k]=f,hidden:false};
 new Function('window','document','Worker','performance','setTimeout','clearTimeout','requestAnimationFrame','cancelAnimationFrame',source)(win,doc,Worker,{now:()=>now},(f,ms)=>{check(ms===8000);timers.set(++id,f);return id},i=>timers.delete(i),f=>{frames.set(++id,f);return id},i=>frames.delete(i));
 return {node,timeline,workers,timers,intervals,paints:()=>painted,watch(ms){now+=ms;[...intervals.values()].forEach(f=>f())},events,doc,docEvents,frames,step(ms){now+=ms;const next=[...frames.values()];frames.clear();next.forEach(f=>f(now))},reply(w,ok=true,result={}){w.onmessage({data:{id:w.message.id,ok,result,error:'fixture error'}})}};
}
let h=harness();h.node('load').onclick();let w=h.workers[0];check(h.node('load').disabled);check(h.timers.size===1);
h.reply(w);check(w.dead);check(h.timers.size===0);check(!h.node('play').disabled);
h.reply(w,false);check(!h.node('play').disabled);check(!h.node('status').textContent.includes('failed'));
h.node('play').onclick();h.step(16);h.step(16);h.step(50);h.step(50);check(h.node('status').textContent.includes('frame p50/p95'));check(h.node('status').textContent.includes('CPU draw p95'));
h.step(1000);check(Number(h.node('seek').value)<.35);check(h.frames.size===1);
h.node('pause').onclick();check(h.frames.size===0);
h.node('seek').value='999';h.node('seek').oninput();check(h.node('seek').value==='2');check(h.node('status').textContent.includes('no frame sample'));
h.node('load').onclick();w=h.workers.at(-1);[...h.timers.values()][0]();check(w.dead);check(!h.node('load').disabled);check(h.node('play').disabled);check(h.node('status').textContent.includes('timed out'));h.reply(w);check(h.node('play').disabled);
h.node('load').onclick();w=h.workers.at(-1);w.onmessageerror();check(w.dead);check(h.timers.size===0);check(h.node('status').textContent.includes('invalid worker message'));
h.node('load').onclick();w=h.workers.at(-1);h.reply(w,true,null);check(w.dead);check(h.node('status').textContent.includes('bad receipt'));
h.node('load').onclick();w=h.workers.at(-1);h.events.pagehide();check(w.dead);check(!h.node('load').disabled);check(h.timers.size===0);h.reply(w);check(h.node('play').disabled);
h.node('load').onclick();w=h.workers.at(-1);h.reply(w);check(!h.node('play').disabled);
h.timeline.play={release:.08,arrival:.29};
h.node('play').onclick();h.step(16);
h.step(1000);check(Number(h.node('seek').value)===.08);
h.step(1000);check(Math.abs(Number(h.node('seek').value)-.24)<1e-8);
h.step(1000);check(Number(h.node('seek').value)===.29);h.node('pause').onclick();
// If rendering callbacks stall but foreground tasks run, resume from the
// same timeline instead of jumping to the result or starting another loop.
h=harness();h.node('load').onclick();h.reply(h.workers[0]);
h.timeline.play={release:.08,arrival:.29};h.node('play').onclick();
check(h.intervals.size===1);h.step(16);const painted=h.paints();
h.watch(60);check(Number(h.node('seek').value)===0);check(h.frames.size===1);
h.watch(60);check(Number(h.node('seek').value)===.08);check(h.frames.size===1);
h.watch(120);check(Math.abs(Number(h.node('seek').value)-.20)<1e-8);
h.watch(120);check(Number(h.node('seek').value)===.29);check(h.paints()===painted);
h.doc.hidden=true;h.docEvents.visibilitychange();check(h.frames.size===0);
check(h.intervals.size===0);h.watch(500);check(Number(h.node('seek').value)===.29);
h.doc.hidden=false;h.docEvents.visibilitychange();check(h.frames.size===0);
h.node('play').onclick();check(h.intervals.size===1);h.node('pause').onclick();check(h.intervals.size===0);
h.node('play').onclick();check(h.intervals.size===1);h.events.pagehide();check(h.intervals.size===0);
console.log({assertions:count,scope:'mocked DOM, worker lifecycle and animation clock'});
