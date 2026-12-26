'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
function verify(source){
 const start=source.indexOf('let referenceRequest=null;'),end=source.indexOf('function passingReferenceApplicable(',start);
 assert(start>=0&&end>start);
 const version=Number(source.match(/const SIMULATION_WORKER_VERSION=(\d+);/)?.[1]);assert(Number.isInteger(version));
 const make=new Function('Worker',`
 const SIMULATION_WORKER_VERSION=${version};
 let benchmarkSnapshot=null,calledRun=null,sim=[{rx:[{x:0,z:0}],cv:[{x:1,z:1}],ru:[{x:2,z:2}],ol:[{x:3,z:3}]}],s=['TEST','1st',10,25,3.4,'Cover 3'],snapEPTable=new Map([['a',{n:50,sum:20}]]),gameBoard={quarter:2,seconds:10},clockPolicy='normal',fallbacks=0,telemetry=[];
 const window={PGPerf:{record:(k,v)=>telemetry.push([k,v])}},performance={now:()=>100};
 function routeName(){return 'go';}function inBenchmarkState(f){return f();}function lockSnapBenchmark(){fallbacks++;return {fallback:true};}
 function simulationInput(){return {seedPlay:123};}function packLiveTimeline(){return {frames:new Float64Array(42)};}
 `+source.slice(start,end)+`
 return {seed:(run=null)=>{calledRun=run;benchmarkSnapshot={limit:4};},start:startReferenceRequest,cancel:cancelReferenceRequest,finish:deferredBenchmark,valid:validReferenceResult,state:()=>({referenceRequest,benchmarkSnapshot,fallbacks,telemetry})};`);
 const workers=[];
 class MockWorker{constructor(url){assert.equal(url,'./engine/simulation-worker.js?v='+version);this.terminated=0;workers.push(this);}postMessage(data,transfer){this.data=data;this.transfer=transfer;}terminate(){this.terminated++;}}
 const app=make(MockWorker);
 const pt={x:0,z:1},best={i:0,type:'bullet',release:1,from:pt,target:pt,score:170,prob:.7,risk:.05,sep:2,space:3,pressure:2,expectedGain:8,decisionEPA:.1,decisionValue:.2,tdProbability:0,conversionProbability:.4};
 const result={scan:{tested:10,refined:5,step:.15,best,byReceiver:[best],byType:[best]},frame:Object.fromEntries(['rx','cv','ru','ol'].map(k=>[k,[pt]]))};
 function send(worker,result,id=1,ok=true){worker.onmessage({data:{id,ok,result,computeMs:22}});}
 assert(app.valid(result,4));assert(!app.valid({...result,scan:{...result.scan,best:{...best,release:5}}},4));assert(!app.valid({...result,frame:{}},4));assert(!app.valid({...result,scan:{...result.scan,best:{...best,score:NaN}}},4));
 app.seed();app.start();let a=workers.at(-1);assert.equal(a.data.job.kind,'reference');assert.equal(a.data.job.pocket,4);assert.equal(a.data.input.reviewEP[0][0],'a');assert.equal(a.transfer[0],a.data.job.timeline.frames.buffer);send(a,result);assert.equal(app.finish().best.score,170);assert.equal(app.state().fallbacks,0);assert.equal(app.state().referenceRequest,null);assert.equal(app.state().benchmarkSnapshot,null);
 app.seed();app.start();a=workers.at(-1);send(a,null);assert.equal(app.finish(),null);assert.equal(app.state().fallbacks,0);
 app.seed();app.start();a=workers.at(-1);send(a,{bad:true});assert(app.finish().fallback);
 app.seed();app.start();a=workers.at(-1);send(a,result,2);assert(app.finish().fallback);
 app.seed();app.start();a=workers.at(-1);a.onerror();assert(app.finish().fallback);
 app.seed();app.start();a=workers.at(-1);assert(app.finish().fallback);assert(a.terminated>0);send(a,result);assert.equal(app.state().referenceRequest,null);
 app.seed();app.start();a=workers.at(-1);app.seed();app.start();let b=workers.at(-1);send(a,result);assert(!app.state().referenceRequest.ready);send(b,result);assert.equal(app.finish().best.score,170);
 app.seed({name:'DUO'});let before=workers.length;app.start();assert.equal(workers.length,before);app.cancel();
 const unsupported=make(undefined);unsupported.seed();unsupported.start();assert(unsupported.finish().fallback);
 class BrokenWorker{constructor(){throw Error('unavailable');}}const broken=make(BrokenWorker);broken.seed();broken.start();assert(broken.finish().fallback);
 return {transactionCases:10,invalidResultChecks:3,staleReplyGuard:true,transferCheck:true};
}
module.exports=verify;
if(require.main===module)console.log(verify(fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8')));
