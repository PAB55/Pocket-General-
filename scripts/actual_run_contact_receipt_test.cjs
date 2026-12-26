'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),T=require('../engine/engine2-timeline'),W=require('../engine/simulation-worker'),old=require(path.resolve(process.argv[2],'engine/simulation-worker')),G=require('../engine/tactical-locomotion');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8'),DT=1/60,cl=(v,a,b)=>Math.max(a,Math.min(b,v)),source=html.slice(html.indexOf('function recordedRunContactAt('),html.indexOf('function tacticalTrackAt(')),recorded=new Function('cl','DT',source+'return recordedRunContactAt')(cl,DT);
function pack(sim){const keys=['rx','cv','ru','ol'],counts=keys.map(k=>sim[0][k].length),stride=counts.reduce((n,x)=>n+x*2,0),frames=new Float64Array(sim.length*stride);let at=0;for(const f of sim)for(const key of keys)for(const p of f[key]){frames[at++]=p.x;frames[at++]=p.z;}return {frames,counts,length:sim.length};}
let clips=0,rows=0,contacts=0,secondLevel=0,skill=0,labPairs=0,controls=0,qbRuns=0,empty=0,maxGap=0,bytes=0,maxBytes=0;
for(const call of ['INSIDE ZONE','OUTSIDE ZONE','POWER','COUNTER'])for(const dir of [-1,1])for(const seed of [1,7,12,83,443011,7192]){
 const input=T.demoRunInput(call,dir,seed),lab=W.calculateSimulation(input,{kind:'render-run-timeline'});assert.deepEqual(lab,old.calculateSimulation(input,{kind:'render-run-timeline'}));if(lab.play.mesh===null)continue;
 const sim=W.calculateSimulation(input,null).sim,timeline=pack(sim),cvN=sim[0].cv.length,ruN=sim[0].ru.length,job={kind:'run',event:{i:-1,result:'HANDOFF',gain:0,score:0,end:lab.play.mesh},timeline};
 const base=old.calculateSimulation(input,job),without=W.calculateSimulation(input,job),candidate=W.calculateSimulation(input,{...job,event:{...job.event,captureRunContacts:true}}),{runContactFrames,...physical}=candidate;
 assert.deepEqual(base,without);assert.deepEqual(physical,base);assert.equal(runContactFrames.length,base.runFrames.length);assert(!('captureRunContacts' in candidate));
 const nbytes=Buffer.byteLength(JSON.stringify(runContactFrames));bytes+=nbytes;maxBytes=Math.max(maxBytes,nbytes);clips++;
 assert.equal(recorded(candidate,candidate.catchAt-DT,cvN,ruN),null);
 for(let k=0;k<runContactFrames.length;k++){
  const row=runContactFrames[k],frame=base.runFrames[k],off=frame.rx.concat(frame.ol),def=frame.cv.concat(frame.ru),at=candidate.catchAt+k*DT,contact=recorded(candidate,at,cvN,ruN);rows++;assert.equal(contact.length,22);
  const labRow=lab.blocks[k]||[];assert.deepEqual(row.map(([i,j])=>[1+i,j<cvN?11+ruN+j:11+j-cvN]),labRow);labPairs+=row.length;
  const want=Array(22).fill(null);for(const [i,j] of row){assert(i!==4);assert(i>=0&&i<10&&j>=0&&j<cvN+ruN);const gap=Math.hypot(off[i].x-def[j].x,off[i].z-def[j].z);assert(gap<1.7+1e-9);maxGap=Math.max(maxGap,gap);contacts++;skill+=+(i<5);secondLevel+=+(j<cvN);const a=1+cvN+ruN+(i>=5?i-5:i+5),b=1+j;(want[a]??=[]).push(b);(want[b]??=[]).push(a);}
  assert.deepEqual(contact,want);assert.deepEqual(recorded(candidate,at+DT*.1,cvN,ruN),want);assert.deepEqual(recorded(candidate,at,cvN,ruN),contact);
  if(!row.length)empty++;
 }
 assert(recorded({...candidate,runContactFrames:undefined},candidate.catchAt+.1,cvN,ruN).every(v=>v===null));
 if(seed===1){const control={...job,event:{...job.event,result:'SCRAMBLE',captureRunContacts:true}},a=W.calculateSimulation(input,control),b=old.calculateSimulation(input,{...control,event:{...job.event,result:'SCRAMBLE'}});assert.deepEqual(a,b);controls++;
  const qjob={...job,event:{...job.event,result:'QB RUN',end:.45}},a0=old.calculateSimulation(input,qjob),a1=W.calculateSimulation(input,{...qjob,event:{...qjob.event,captureRunContacts:true}});const {runContactFrames:rr,...rest}=a1;assert.deepEqual(a0,rest);assert.equal(rr.length,a0.runFrames.length);qbRuns++;}
}
assert(clips>=40&&contacts>100&&skill>0&&secondLevel>0&&contacts===labPairs);
console.log(JSON.stringify({clips,rows,contacts,skill,secondLevel,labPairs,controls,qbRuns,empty,maxGap,bytes,maxBytes,unmodifiedPhysicalReceipts:true},null,2));
