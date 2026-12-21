'use strict';
const fs=require('node:fs'),path=require('node:path');
function verifyTransactions(source){
 const lines=source.split('\n'),get=n=>{let i=lines.findIndex(x=>x.startsWith('function '+n+'('));if(i<0)throw Error(n);if(lines[i].endsWith('}'))return lines[i];let j=lines.findIndex((x,k)=>k>i&&x==='}');return lines.slice(i,j+1).join('\n')};
 const body=['pauseFrameTelemetry','startPhysicsAction','cancelPhysicsAction','validPhysicsResult'].map(get).join('\n');
 const test=new Function(body+`
 let physicsPending=null,continuation=null,trajectoryPending=new Map(),phase='live',t=1.2,raf=1,clock=10,trajectoryWorker={terminate(){terminated++;}},terminated=0,requests=[],timers=new Map(),seq=0,commits=[],fallbacks=0,errors=[],unavailable=false;
 let pauses=0,qualifierPauses=0;const cadenceSample={last:9},engine2Qualification={pause(){qualifierPauses++;}},performance={now:()=>clock},window={PGPerf:{pause(){pauses++;},record(){}}},cancelAnimationFrame=()=>{},simulationInput=()=>({}),packLiveTimeline=()=>({frames:new Float64Array(2)}),unpackTrajectory=x=>x?.valid?x:null,recoverGameplay=e=>errors.push(e),setTimeout=f=>{timers.set(++seq,f);return seq},clearTimeout=id=>timers.delete(id),requestTrajectory=(i,accept,fail,j)=>{if(unavailable)return false;requests.push({accept,fail,j});return true;};
 const start=()=>startPhysicsAction('trajectory',null,()=>{fallbacks++;return {fallback:true}},x=>commits.push({x,t,phase})),check=(v,m)=>{if(!v)throw Error(m)};
 start();start();check(pauses===1&&qualifierPauses===1&&cadenceSample.last===null,'Live phase must pause frame sampling once');check(requests.length===1&&physicsPending,'Concurrent action not locked');t=2.8;requests[0].accept({valid:true},5);check(commits.length===1&&commits[0].t===1.2&&!physicsPending,'Visible frame not preserved');requests[0].accept({valid:true},5);check(commits.length===1,'Duplicate completion');
 start();cancelPhysicsAction();requests[1].accept({valid:true},5);check(commits.length===1,'Stale reply committed');
 start();requests[2].fail();check(fallbacks===1&&commits.length===2&&!physicsPending,'Worker failure did not recover');
 start();[...timers.values()][0]();check(fallbacks===2&&terminated===1&&commits.length===3,'Timeout fallback');requests[3].accept({valid:true},5);check(commits.length===3,'Late timeout reply committed');
 start();requests[4].accept({invalid:true},5);check(fallbacks===3&&commits.length===4,'Invalid response did not fall back');
 unavailable=true;start();check(fallbacks===4&&commits.length===5&&!physicsPending,'No Worker fallback');
 check(errors.length===0,'Unexpected recovery error');
 check(validPhysicsResult({end:1.8,i:0,result:'COMPLETE',airFrames:[{}]},'pass',{release:1,i:0})&&!validPhysicsResult({end:.5,i:0,result:'COMPLETE',airFrames:[{}]},'pass',{release:1,i:0}),'Pass frame validity');
 return {passed:true,scenarios:7,commits:commits.length};
 `);return test();
}
module.exports=verifyTransactions;
if(require.main===module)console.log(verifyTransactions(fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8')));
