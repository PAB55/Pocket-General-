'use strict';
// Offline trace; neither instrumented variant can run in the live game.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),Module=require('node:module');
const worker=path.resolve(__dirname,'../engine/simulation-worker.js'),raw=fs.readFileSync(worker,'utf8');
const {openReleaseSource}=require('./short_zone_open_release_audit.cjs');
function replace(s,a,b){assert.equal(s.split(a).length,2,a);return s.replace(a,b);}
function trace(s) {
 s=replace(s,'frames.push(copyFrame(players));','frames.push(copyFrame(players));\n  if(!forecast&&e.captureCatchAttempt)(e.contactTrace??=[]).push({k,elapsed,ball,z,velocity:defenders.map(d=>[d.vx,d.vz]),aim:[]});');
 s=replace(s,"move(p,target,v,acc,through,key==='rx'?26.65:26.4);", "if(!forecast&&e.captureCatchAttempt&&key==='cv')e.contactTrace[k].aim[i]=target;\n   move(p,target,v,acc,through,key==='rx'?26.65:26.4);");
 s=replace(s,'actualAttempt:actual.catchAttempt??null','actualAttempt:actual.catchAttempt??null,contactTrace:actual.contactTrace?.map((f,k)=>({...f,cv:actual.airFrames[k].cv,ru:actual.airFrames[k].ru,rx:actual.airFrames[k].rx[actual.i]})),contactOpportunities:actual.contactOpportunities,intendedTravel:actual.travel');
 return s;
}
function load(s) {const m=new Module(worker,module);m.filename=worker;m.paths=module.paths;m._compile(trace(s),worker);return m.exports.calculateSimulation;}
const a=load(raw),b=load(openReleaseSource()),untouched=require(worker).calculateSimulation;
const dist=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z),dot=(a,b)=>a[0]*b[0]+a[1]*b[1],cross=(a,b)=>a[0]*b[1]-a[1]*b[0],rd=v=>v==null?null:+v.toFixed(3);
function at(c,k,i) {
 const t=c.diagnostics.contactTrace[k],p=c.diagnostics.contactTrace[k-1];
 if(!t||!p)return null;
 const d=t.cv.concat(t.ru)[i],v=t.velocity[i],mag=dist(t.ball,p.ball),
  u=mag>1e-9?[(t.ball.x-p.ball.x)/mag,(t.ball.z-p.ball.z)/mag]:[0,0],
  aim=t.aim[i],disp=[d.x-t.ball.x,d.z-t.ball.z];
 return {elapsed:rd(t.elapsed),ballHeight:rd(t.z),bodyBallGap:rd(dist(d,t.ball)),receiverBallGap:rd(dist(t.rx,t.ball)),
  bodyReceiverGap:rd(dist(d,t.rx)),bodyAhead:rd(dot(disp,u)),bodyOffset:rd(cross(disp,u)),
  bodySpeed:rd(Math.hypot(...v)),velocityAcrossBall:rd(cross(v,u)),
  lead:aim?rd(dot([aim.x-t.ball.x,aim.z-t.ball.z],u)):null,
  arrivalRemaining:rd(c.diagnostics.intendedTravel-t.elapsed)};
}
function catchSummary(c) {
 const at=c.diagnostics.actualAttempt;
 return at?{elapsed:rd(at.elapsed),reach:rd(at.reach),separation:rd(at.separation),height:rd(at.height)}:null;
}
function rawParity(u,v) {
 const {contactTrace,contactOpportunities,intendedTravel,...d}=v.diagnostics;
 assert.deepEqual(u,{...v,diagnostics:d});
}
const out={choices:0,newPicks:[],gained:[],lost:[]};
for(const x of JSON.parse(fs.readFileSync(process.argv[2],'utf8')))for(const release of [.82,1.19,1.55,2.07]){
 const job={kind:'throw-probe',release,diagnostics:true};
 const old=a(x,job),trial=b(x,job),live=untouched(x,job);
 for(const [j,u] of old.candidates.entries()){
  const v=trial.candidates[j];out.choices++;
  rawParity(live.candidates[j],u);
  if(u.result===v.result)continue;
  const k=Math.round((v.contact?.at??u.contact?.at??v.diagnostics.actualAttempt?.elapsed??u.diagnostics.actualAttempt?.elapsed??0)*60);
  const focus=(v.result==='COMPLETE'?v:u).diagnostics.contactTrace[k];
  const nearest=focus?.cv.concat(focus.ru).map((p,i)=>({i,gap:dist(p,focus.rx)})).sort((a,b)=>a.gap-b.gap||a.i-b.i)[0].i;
  const involved=v.contact?.defender??u.contact?.defender??nearest??null;
  const fromPeer=involved==null?null:u.diagnostics.contactOpportunities.find(r=>r.defender===involved);
  const toPeer=involved==null?null:v.diagnostics.contactOpportunities.find(r=>r.defender===involved);
  const ta=u.diagnostics.contactTrace,tb=v.diagnostics.contactTrace;
  const commonBeforeContact=Math.min(ta.length,tb.length,
   Math.round(Math.min(u.contact?.at??Infinity,v.contact?.at??Infinity)*60)+1);
  const sharedBallReceiverBeforeContact=ta.slice(0,commonBeforeContact).every((f,i)=>
   f.ball.x===tb[i].ball.x&&f.ball.z===tb[i].ball.z&&f.z===tb[i].z&&f.rx.x===tb[i].rx.x&&f.rx.z===tb[i].rx.z);
  const row={day:x.day,snap:x.snap,cover:x.s[5],concept:x.s[0],release,receiver:u.receiver,type:u.type,
   releaseSeparation:rd(u.diagnostics.releaseSeparation),original:u.result,candidate:v.result,sharedBallReceiverBeforeContact,
   arrival:[catchSummary(u),catchSummary(v)],contacts:[u.contact,v.contact],sameDefenderOpportunities:[fromPeer??null,toPeer??null],
   trace:involved==null?null:{defender:involved,frames:[k-8,k-4,k-1,k].map(j=>[at(u,j,involved),at(v,j,involved)])}};
  if(v.result==='INTERCEPTION')out.newPicks.push(row);
  if(v.result==='COMPLETE')out.gained.push(row);
  if(u.result==='COMPLETE')out.lost.push(row);
 }
}
console.log(JSON.stringify(out,null,2));
