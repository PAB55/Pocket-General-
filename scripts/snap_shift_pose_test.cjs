'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const M=require('../engine/tactical-locomotion'),F=require('../engine/engine2-ground-contacts');
const source=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const one=n=>source.split('\n').find(x=>x.startsWith('function '+n+'('));
const block=n=>source.match(new RegExp('^function '+n+'\\([^]*?^\\}','m'))?.[0];
const actual=source.slice(source.indexOf('let tacticalTrack=null'),source.indexOf('function drawFrame(){'));
assert(actual.includes('function shiftPoseContext')&&actual.includes('function tacticalTrackAt'));
const make=new Function('M','F','base','target','snapAt',`
 const cl=(x,a,b)=>Math.max(a,Math.min(b,x)),mix=(a,b,u)=>a+(b-a)*u,dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),copyFrame=structuredClone,DT=1/60;
 const window={PGTacticalLocomotion:M,PGEngine2GroundContacts:F},engine2Params=new URLSearchParams(),spriteGroundGait=true,isBlocker=()=>false;
 const shift={base,target,started:100,duration:1950},qb={x:0,z:-4};let phase='pre',scenarioInfo={},calledRun=null,preShift=shift,shiftPresentation=null,sim=[base],largestLiveRead=-1;
 ${one('preShiftFrame')}
 ${block('sameSnapAlignment')}
 const SHIFT_POSE_TAIL=1;
 ${one('shiftPoseTime')}
 ${block('captureShiftPresentation')}
 const now=100+snapAt*1000,offset=cl((now-shift.started)/1000,0,1.95),shown=preShiftFrame(base,target,(now-shift.started)/shift.duration);
 const visualQB=at=>phase==='pre'?qb:{x:.05*at,z:qb.z-.6*at};
 const visualFrame=at=>{largestLiveRead=Math.max(largestLiveRead,at);if(phase==='pre')return sim[0];const f=copyFrame(shown);for(const [i,k] of ['cv','ru','rx','ol'].entries())for(const [j,p] of f[k].entries()){p.x+=at*(i===0?-.4:.5)*((j%2)*2-1);p.z+=at*(k==='cv'?1:k==='ru'?-1:2);}return f;};
 ${actual}
 const getTrack=run=>run?tactical3DTrack:tacticalTrack;
 const read=(at,run,event=null)=>tacticalTrackAt(at,event,run,shiftPoseContext(100+snapAt*1000));
 return {read,shown,getTrack,pre(at,run){return tacticalTrackAt(at,null,run,shiftPoseContext(100+at*1000));},
   snap(){shiftPresentation=captureShiftPresentation(shift,100+snapAt*1000,shown);preShift=null;sim=[shown];phase='live';},
   settle(){shiftPresentation=captureShiftPresentation(shift,100+snapAt*1000,shown);preShift=null;sim=[shown];},
   rebuild(){sim=[shown];},clear(){shiftPresentation=null;preShift=null;},context:()=>shiftPoseContext(100+snapAt*1000),
   stale(){sim=[copyFrame(shown)];sim[0].cv[0].x+=.01;},
   latest:()=>largestLiveRead,resetRead:()=>{largestLiveRead=-1;},
   oracle(run,at,event=null){const roles=['qb',...base.cv.map(()=> 'cv'),...base.ru.map(()=> 'ru'),...base.ol.map(()=> 'ol'),...base.rx.map(()=> 'rx')];const read=t=>{const f=t<offset?preShiftFrame(base,target,t*1000/1950):visualFrame(t-offset);return [t<offset?qb:visualQB(t-offset),...f.cv,...f.ru,...f.ol,...f.rx];};const b=M.createTrack(roles,read,t=>{if(t-offset<=.16||Number.isFinite(event?.catchAt)&&t-offset>event.catchAt)return null;const ru=roles.flatMap((r,i)=>r==='ru'?[i]:[]),ol=roles.flatMap((r,i)=>r==='ol'?[i]:[]);return roles.map(r=>r==='ol'?ru:r==='ru'?ol:null);},true,null,(t,role)=>t<=offset&&(role==='cv'||role==='ru')),feet=F.create(roles,read,b);const m=b(at+offset),f=feet(at+offset,read(at+offset),m);return m.map((x,j)=>({...x,footLock:f[j]}));}
 };
`);
const mk=(n,z)=>Array.from({length:n},(_,i)=>({x:(i-(n-1)/2)*3,z}));
const base={cv:mk(7,8),ru:mk(4,2),ol:mk(5,0),rx:mk(5,-1.5)},target=structuredClone(base);
for(const k of ['cv','ru'])target[k].forEach((p,i)=>{p.x+=(i%2?1:-1)*(1+i/5);p.z+=(i%2?.5:-.5);});
let checks=0,cache=0,maxNumericDelta=0;
function equalPose(a,b){if(typeof a==='number'){const delta=Math.abs(a-b);assert(Number.isFinite(b)&&delta<=1e-10,'numeric pose mismatch: '+delta);maxNumericDelta=Math.max(maxNumericDelta,delta);return;}
 if(a&&typeof a==='object'){assert.deepEqual(Object.keys(a),Object.keys(b));for(const k of Object.keys(a))equalPose(a[k],b[k]);return;}assert.equal(a,b);}

for(const at of [.01,.287,.4,.783,1.012,1.114,1.315,1.7,1.95])for(const run of [false,true]){
 const a=make(M,F,base,target,at);const last=a.pre(at,run);const preBefore=a.getTrack(run).history.baseTrack.frameCount();
 assert.equal(preBefore,Math.floor(at*30)+1);
 if(at===1.95){a.settle();equalPose(a.read(0,run),last);}
 a.snap();a.resetRead();const first=a.read(0,run);equalPose(first,last);cache+=a.getTrack(run).history.reused;assert(a.latest()<=1e-12);
 const ev={catchAt:.45,result:'INCOMPLETE',i:1,release:.3};
 for(const t of [0,.017,.09,.18,.34,.6,.11,0]){
  a.resetRead();const p=a.read(t,run,ev);assert(a.latest()<=t+1e-9);const expected=a.oracle(run,t,ev);equalPose(p,expected);checks+=p.length;
 }
 a.rebuild();equalPose(a.read(.34,run,ev),a.oracle(run,.34,ev));
 a.stale();assert.equal(a.context(),null,'different alignment must reject the history');a.clear();assert.equal(a.context(),null);
}
console.log({actualSource:true,actorSamples:checks,maxNumericDelta,verifiedPrefixRowsReused:cache,settledPoseExact:true,rewindAndRebuild:true,noFutureRead:true,staleGuard:true});
