'use strict';
const fs=require('node:fs'),path=require('node:path');
function checkPlayback(source){
 const lines=source.split('\n'),get=name=>{let i=lines.findIndex(x=>x.startsWith('function '+name+'('));if(i<0)throw Error('Missing '+name);if(lines[i].endsWith('}'))return lines[i];let j=lines.findIndex((x,k)=>k>i&&x==='}');if(j<0)throw Error('Unterminated '+name);return lines.slice(i,j+1).join('\n');},check=(ok,m)=>{if(!ok)throw Error(m)},near=(a,b)=>Math.abs(a-b)<1e-9;
 const {playbackStep:step,playbackStepLimit:limit}=new Function(get('playbackStep')+'\n'+get('playbackStepLimit')+';return {playbackStep,playbackStepLimit};')();
 let p=step(0,null,1000);check(p.at===0,'First rendered frame starts at snap');
 p=step(p.at,p.stamp,1016);check(near(p.at,.016),'Normal frame rate');
 p=step(p.at,p.stamp,1216);check(near(p.at,.066),'Browser stall must not skip 200ms');
 p=step(p.at,p.stamp,1232);check(near(p.at,.082),'No deferred catch-up jump');
 p=step(p.at,p.stamp,1231);check(near(p.at,.082),'Out-of-order timestamp cannot rewind');
 p=step(1.25,null,9000);check(p.at===1.25,'Frozen release preserved after waiting');
 p=step(p.at,p.stamp,9033);check(near(p.at,1.283),'Thirty FPS remains real-time');
 for(const stage of ['flight','yac','scramble']){
  check(near(step(1,1000,1100,1,limit(stage)).at,1.100),'Resolved play catches up after a 100ms delay: '+stage);
  check(near(step(1,1000,1800,1,limit(stage)).at,1.120),'Large delay remains bounded: '+stage);
 }
 for(const stage of ['live','pre','choose'])check(near(step(1,1000,1100,1,limit(stage)).at,1.050),'Read window still protected: '+stage);
 check(source.includes("if(phase==='flight'&&t>=flight.end){t=flight.end;"),'Show the exact arrival before the result or continuation');
 check(source.includes("if((phase==='yac'||phase==='scramble')&&t>=flight.end){t=flight.end;"),'Do not jump past the whistle');
 const mesh=new Function('kind','const log=[];let pendingRunMesh=null,phase="live",t=0,release=0,raf=1,calledRun={dir:1},flight=null;const targets=()=>{},adjustButtons=()=>{},actions=a=>log.push(["actions",a.map(x=>x[0])]),msg=()=>{},cancelAnimationFrame=()=>{},frameAt=()=>({}),optionReadEdge=()=>2,coachAutoQB=()=>false,draw=()=>log.push(["draw",t]),resolveDesignedOption=()=>{},runAfterCatch=e=>{log.push(["handoff",e.end]);return e},startDesignedRunPlayback=(at,qb)=>{phase=qb?"scramble":"yac";log.push(["run",at,qb])},startDesignedQBRun=at=>startDesignedRunPlayback(at,true),startRunPhysics=(e,qb)=>{runAfterCatch(e);startDesignedRunPlayback(e.end,qb);};'+get('queueRunMesh')+'\n'+get('playRunMesh')+'\nqueueRunMesh(.55,kind);const before={t,phase,pending:pendingRunMesh.at};playRunMesh();return {before,t,phase,release,log,pendingRunMesh};');
 for(const [kind,phase] of [['option','choose'],['qb','scramble'],['handoff','yac']]){
  const result=mesh(kind);check(result.before.t===0&&result.before.phase==='live'&&result.before.pending===.55,'Queue preserves snap frame '+kind);
  check(result.t===.55&&result.phase===phase&&result.pendingRunMesh===null,'Mesh transition at exact exchange '+kind);
  if(kind==='option')check(result.release===.55&&result.log.some(x=>x[0]==='actions'&&x[1].includes('QB KEEP')),'Read option freezes at mesh');
 }
 check(source.includes("pendingRunMesh&&t>=pendingRunMesh.at&&pendingRunMesh.at<=limit"),'Mesh cannot trigger before its simulated frame');
 check(source.includes("cancelAnimationFrame(raf);window.PGPerf?.pause();phase='choose';pick=i;release=t"),'Receiver selection freezes release and animation');
 check(source.includes("phase='flight';t=release;resetPlaybackClock()"),'Throw resumes locked frame');
 return {passed:true,checks:28};
}
module.exports=checkPlayback;
if(require.main===module)console.log(checkPlayback(fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8')));
