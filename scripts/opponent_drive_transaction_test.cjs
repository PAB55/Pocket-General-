'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
function verify(source){
 const lines=source.split('\n'),get=n=>{const i=lines.findIndex(l=>l.startsWith('function '+n+'('));if(i<0)throw Error(n);return lines[i].endsWith('}')?lines[i]:lines.slice(i,lines.findIndex((l,j)=>j>i&&l==='}')+1).join('\n')};
 const version=source.match(/^const SIMULATION_WORKER_VERSION=(\d+);/m)?.[1];
 assert(version,'Worker version declaration missing');
 const make=new Function('enabled',`
 let camp={year:1,week:3,quarter:2,seconds:300,opponentTimeouts:3},record={result:'PUNT'},n=4,s=['CPU','4th',7,45],driveDone=true,phase='post',doneCalls=0,fallbacks=0,terminations=0,posted=null,timer=null,worker=null,errors=0;
 const SIMULATION_WORKER_VERSION=${version},hash32=()=>17,readStore=()=>({enabled}),actions=()=>{},msg=()=>{},recoverGameplay=()=>errors++,opponentPhysicsInput=(c,spot,seed,available)=>({spot,seed,available,quarter:c.quarter,seconds:c.seconds,team:'KC',qb:{id:'q'},opponentPuntModel:'nflverse-clean-punt-w1-12',opponentTimeouts:c.opponentTimeouts}),transitionGame=(c,e)=>{c.seconds-=5;e.opponentResolver(c,20,17,295)},opponentPossession=()=>{fallbacks++;return {source:'statistical'}};
 const setTimeout=fn=>{timer=fn;return 1},clearTimeout=()=>{};
 class Worker{constructor(url){worker=this;this.url=url;}terminate(){terminations++;}postMessage(v){posted=v;}}
 `+['validPuntPlacement','validOpponentTimeoutBudget','validOpponentTimeoutReceipt','validOpponentPhysics','verifyOpponentInterceptions','verifyOpponentDeflections','verifyOpponentSacks','verifyOpponentTackles','verifyOpponentRushing','verifyOpponentPassing','requestOpponentPhysics'].map(get).join('\n')+`
 const e=record,run=()=>requestOpponentPhysics(e,()=>{doneCalls++;}),reply=result=>worker.onmessage({data:{ok:true,result}}),timeout=()=>timer(),error=()=>worker.onerror(),stale=()=>{camp={...camp}},resolve=(mismatch=false,budget=3)=>e.opponentResolver?.({quarter:2,seconds:mismatch?294:295,opponentTimeouts:budget},20,17,295);
 return {e,run,reply,timeout,error,stale,resolve,status:()=>({phase,doneCalls,fallbacks,terminations,posted,workerURL:worker?.url,errors,seconds:camp.seconds})};`);
 const good={source:'physics',duration:40,points:0,defensivePoints:0,extraPossessions:0,snaps:1,nextSpot:30,kind:'punt',end:18,punt:{schema:1,model:'nflverse-clean-punt-w1-12',spot:18,receivingSpot:30,net:52,touchback:false,sampleCount:192},opponentTimeoutReceipt:{schema:1,start:3,remaining:3,events:[]},playLog:[{}],playerRoleEvidence:[],qbAgentEvidence:[]};
 let a=make(true);assert(a.run());assert.equal(a.status().phase,'opponent');assert.equal(a.status().seconds,300);assert.equal(a.status().posted.input.seconds,295);assert.equal(a.status().workerURL,'./engine/simulation-worker.js?v='+version);a.reply(good);assert.equal(a.status().doneCalls,1);assert.equal(a.status().phase,'post');const accepted=a.resolve();assert.deepEqual({...accepted,playLog:good.playLog},good);assert.deepEqual(accepted.playLog[0],{verifiedRusher:null,verifiedPasser:null,verifiedTarget:null,verifiedNoTarget:false});assert.equal(a.resolve(true).source,'statistical');assert.equal(a.resolve(false,2).source,'statistical');assert(a.e.opponentPhysicsFallback);a.timeout();assert.equal(a.status().doneCalls,1);assert.equal(a.status().terminations,1);
 a=make(true);assert(a.run());a.timeout();assert(a.e.opponentPhysicsFallback);assert.equal(a.status().doneCalls,1);a.reply(good);assert.equal(a.status().doneCalls,1);
 a=make(true);assert(a.run());a.reply({...good,duration:999});assert(a.e.opponentPhysicsFallback);assert.equal(a.status().doneCalls,1);
 for(const invalid of [{...good,punt:null},{...good,nextSpot:31},{...good,opponentTimeoutReceipt:null},{...good,opponentTimeoutReceipt:{schema:1,start:3,remaining:2,events:[]}}]){a=make(true);assert(a.run());a.reply(invalid);assert(a.e.opponentPhysicsFallback);assert.equal(a.status().doneCalls,1);}
 a=make(true);assert(a.run());a.stale();a.reply(good);assert.equal(a.status().doneCalls,0);assert.equal(a.status().terminations,1);
 a=make(true);assert(a.run());a.error();assert(a.e.opponentPhysicsFallback);assert.equal(a.status().doneCalls,1);
 a=make(false);assert(!a.run());assert.equal(a.status().posted,null);
 return {passed:true,scenarios:10,exactBoundary:true,singleCommit:true,timeoutFallback:true,staleReplyRejected:true};
}
module.exports=verify;if(require.main===module)console.log(verify(fs.readFileSync(path.join(__dirname,'../index.html'),'utf8')));
