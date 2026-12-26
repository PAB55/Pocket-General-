'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),s=fs.readFileSync(require.resolve('../index.html'),'utf8');
const fn=n=>{const a=s.indexOf('function '+n+'('),b=s.indexOf('\n}',a);assert(a>=0&&b>a);return s.slice(a,b+2);};
const lines=['ballAt','visibleBall'].map(n=>s.match(new RegExp('^function '+n+'\\([^\\n]+','m'))[0]).join('\n');
const api=new Function("const P=(x,z)=>({x,z}),mix=(a,b,u)=>a+(b-a)*u,DT=1/60;let record=null,phase='post',throwEvidence=null;"+lines+'\n'+['recordedCatchHeight','actualPassExplanation','closestRecordedNoAttemptArrival','filmPassExplanation','filmContactCheckpoint'].map(fn).join('\n')+"\nconst filmArrivalEvidenceCache=new WeakMap();return {closest:closestRecordedNoAttemptArrival,explain:filmPassExplanation,checkpoint:filmContactCheckpoint,set:(e,p,t)=>{record=e;phase=p;throwEvidence=t}}")();
const base={i:1,type:'touch',release:.75,end:.75+60/60,result:'INCOMPLETE',deadReason:'OFF TARGET · INCOMPLETE',offTarget:true,travel:1,from:{x:0,z:0},target:{x:0,z:10},height:()=>1.5,airFrames:Array.from({length:61},(_,k)=>({rx:[null,{x:k===51||k===55?1.6:3,z:10*k/60}]}))};
const a=api.closest(base,35);assert.equal(a.at,.75+51/60);assert.equal(a.elapsed,51/60);assert.equal(a.reach,1.6);
const t={event:{i:1,type:'touch',release:.75},input:{s:[0,0,0,35]}};
api.set(base,'post',t);assert(!api.explain(base).message.includes('Closest recorded'));assert.equal(api.checkpoint(base),null);
api.set(base,'film',t);assert.equal(api.explain(base).label,'View closest arrival');assert.equal(api.explain(base).at,a.at);assert.match(api.explain(base).message,/off target.*1\.60 yd.*1\.60s.*1\.45 yd/);assert.equal(api.checkpoint(base).at,a.at);
api.set(base,'film',{...t,event:{...t.event,release:.8}});assert.equal(api.checkpoint(base),null);
api.set(null,'film',t);assert.equal(api.checkpoint(base),null);
for(const modify of [{catchAttempt:{}},{passContact:{}},{tipRecovery:{}},{deflection:{}},{end:1.65},{from:null},{target:{x:NaN,z:0}},{height:undefined},{airFrames:[]},{airFrames:[...base.airFrames.slice(0,60),{rx:[null,{x:NaN,z:10}]}]},{airFrames:base.airFrames.map((v,k)=>k===51?{rx:[null,{x:1.44,z:8.5}]}:v)},{height:()=>5},{deadReason:'PASS OUT OF BOUNDS'}]){
 assert.equal(api.closest({...base,...modify},35),null,JSON.stringify(modify));
}
assert.equal(api.closest(base,NaN),null);assert.equal(api.closest(base,0),null);
const p={...base,offTarget:false,deadReason:'NO REACHABLE CATCH · TIMING / TRAJECTORY'};
api.set(p,'film',t);assert.match(api.explain(p).message,/No catch attempt.*Closest recorded/);
console.log('Recorded no-attempt arrival: exact earliest minimum, safe evidence gating, legacy behavior and exact seek; no catch or grade inference.');
