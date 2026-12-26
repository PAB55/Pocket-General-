'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const M=require('../engine/tactical-locomotion'),F=require('../engine/engine2-ground-contacts');
const h=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8'),one=n=>h.split('\n').find(x=>x.startsWith('function '+n+'('));
const source=h.slice(h.indexOf('let tacticalTrack=null'),h.indexOf('function drawFrame(){'));
const mock=new Function('M','F','frames','runCall',`
 const cl=(x,a,b)=>Math.max(a,Math.min(b,x)),mix=(a,b,u)=>a+(b-a)*u,P=(x,z)=>({x,z}),DT=1/60;
 ${one('interpolateFrame')}
 ${one('copyFrame')}
 const window={PGTacticalLocomotion:M,PGEngine2GroundContacts:F},engine2Params=new URLSearchParams(),spriteGroundGait=true,isBlocker=()=>false;
 let preShift=null,phase='motion',motionFrames=frames,motionClock=0,calledRun=runCall?{}:null,scenarioInfo={},sim=[frames[0]];
 const q={x:0,z:-4},end=(frames.length-1)*DT,history={kind:'manual',base:frames[0],target:frames.at(-1),frames,duration:end*1000,started:0};
 const shiftPresentation={shift:history,offset:end,shown:copyFrame(history.target),qb:q,settling:false};
 const sameSnapAlignment=(a,b)=>['rx','cv','ru','ol'].every(k=>a[k].length===b[k].length&&a[k].every((p,i)=>p.x===b[k][i].x&&p.z===b[k][i].z)),shiftPoseTime=()=>0;
 let maxRead=-1;
 const visualFrame=at=>{maxRead=Math.max(maxRead,at);const f=copyFrame(sim[0]);for(const k of ['cv','ru','ol','rx'])f[k].forEach(p=>{p.z+=at*(k==='cv'||k==='rx'?1:-.2);});return f;};
 const visualQB=at=>({x:0,z:q.z-.1*at});
 ${source}
 const read=(at,event,run)=>tacticalTrackAt(at,event,run,shiftPoseContext(0));
 return {read,move(t,run){motionClock=t;return read(0,null,run);},finish(){phase='pre';motionFrames=[];sim=[history.target];},snap(){phase='live';},reset(){sim=[frames[0]];},context:()=>shiftPoseContext(0),end,latest:()=>maxRead,clearRead:()=>{maxRead=-1;},oracle(run,at){
  const roles=['qb',...frames[0].cv.map(()=> 'cv'),...frames[0].ru.map(()=> 'ru'),...frames[0].ol.map(()=> 'ol'),...frames[0].rx.map(()=> 'rx')],sourceRead=t=>{if(t<=end){const k=cl(t/DT,0,frames.length-1),j=Math.floor(k),f=interpolateFrame(frames[j],frames[Math.min(j+1,frames.length-1)],k-j);return [q,...f.cv,...f.ru,...f.ol,...f.rx];}const f=visualFrame(t-end);return [visualQB(t-end),...f.cv,...f.ru,...f.ol,...f.rx];};
  const contact=t=>{if(t-end<=.16)return null;const ru=roles.flatMap((r,i)=>r==='ru'?[i]:[]),ol=roles.flatMap((r,i)=>r==='ol'?[i]:[]);return !runCall||run?roles.map(r=>r==='ol'?ru:r==='ru'?ol:null):null;};
  const m=M.createTrack(roles,sourceRead,contact,true,null,(t,role)=>t<=end&&['rx','cv','ru'].includes(role)),f=F.create(roles,sourceRead,m);const p=m(at+end),feet=f(at+end,sourceRead(at+end),p);return p.map((x,j)=>({...x,footLock:feet[j]}));
 }};
`);
const players=(n,z)=>Array.from({length:n},(_,i)=>({x:(i-(n-1)/2)*3,z}));
const base={cv:players(7,8),ru:players(4,2),ol:players(5,0),rx:players(5,-1.5)};
let count=0;
function same(x,y){if(typeof x==='number'){assert(Math.abs(x-y)<=1e-10,`numeric mismatch ${x} ${y}`);return;}if(x&&typeof x==='object'){assert.deepEqual(Object.keys(x),Object.keys(y));for(const k of Object.keys(x))same(x[k],y[k]);return;}assert.equal(x,y);}
for(const N of [181,182,361,737])for(const run of [false,true])for(const runCall of [false,true]){
 const frames=Array.from({length:N},(_,i)=>{const f=structuredClone(base),u=Math.min(1,i/(N-61)),k=u*u*(3-2*u);f.rx[1].x-=4*k;f.cv[4].x-=3*k;return f;});
 const a=mock(M,F,frames,runCall);
 const last=a.move(a.end,run);a.finish();same(a.read(0,null,run),last);a.snap();a.clearRead();same(a.read(0,null,run),last);assert(a.latest()<=1e-9);
 for(const t of [0,.03,.19,.5,.14,0]){a.clearRead();const got=a.read(t,null,run);assert(a.latest()<=t+1e-9);same(got,a.oracle(run,t));count+=got.length;}
 a.reset();assert.equal(a.context(),null,'manual history must reject different snap alignment');
}
console.log({actorPoseChecks:count,manualPathRetained:true,actualSource:true,staleAlignment:true,rewindExact:true,designedRunPath:true});
