'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{createPerformanceMonitor}=require('../engine/performance.js');
const source=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8'),lines=source.split('\n'),get=n=>{const i=lines.findIndex(l=>l.startsWith('function '+n+'('));assert(i>=0,n);return lines.slice(i,lines.findIndex((l,j)=>j>i&&l==='}')+1).join('\n')};
const version=source.match(/^const SIMULATION_WORKER_VERSION=(\d+);/m)[1];
const make=new Function('enabled','mode','monitor',`
 let camp={year:1,week:3,quarter:2,seconds:300},record={result:'PUNT'},n=4,s=['CPU','4th',7,45],driveDone=true,phase='post',doneCalls=0,fallbacks=0,terminations=0,posted=null,timer=null,worker=null,errors=0,wall=10,committed=null;
 const window={PGPerf:monitor},performance={now:()=>wall},SIMULATION_WORKER_VERSION=${version},hash32=()=>17,readStore=()=>({enabled}),actions=()=>{},msg=()=>{},recoverGameplay=()=>errors++,opponentPhysicsInput=(c,spot,seed,available)=>({spot,seed,available,quarter:c.quarter,seconds:c.seconds,team:'KC',qb:{id:'q'}}),transitionGame=(c,e)=>{c.seconds-=5;e.opponentResolver(c,20,17,295)},opponentPossession=()=>{fallbacks++;return {source:'statistical'}};
 const setTimeout=fn=>{timer=fn;return 1},clearTimeout=()=>{};
 class Worker{constructor(url){worker=this;this.url=url;}terminate(){terminations++;}postMessage(v){posted=v;}}
 `+['validPuntPlacement','validOpponentTimeoutBudget','validOpponentTimeoutReceipt','validOpponentPhysics','verifyOpponentInterceptions','verifyOpponentDeflections','verifyOpponentTackles','verifyOpponentSacks','verifyOpponentRushing','verifyOpponentPassing','requestOpponentPhysics'].map(get).join('\n')+`
 const e=record,run=()=>requestOpponentPhysics(e,()=>{doneCalls++;if(mode!=='unused'){committed=e.opponentResolver?e.opponentResolver({quarter:2,seconds:mode==='mismatch'?294:295},20,17,295):opponentPossession();}}),reply=(result,ok=true,computeMs=40)=>{wall=110;worker.onmessage({data:{ok,result,computeMs}})},timeout=()=>{wall=4510;timer()},error=()=>{wall=50;worker.onerror()},stale=()=>{camp={...camp}};
 return {e,run,reply,timeout,error,stale,status:()=>({phase,doneCalls,fallbacks,terminations,posted,errors,committed})};`);
const good={source:'physics',duration:40,points:0,defensivePoints:0,extraPossessions:0,snaps:2,nextSpot:30,kind:'punt',playLog:[{},{}],playerRoleEvidence:[],qbAgentEvidence:[]};
function run(mode,event,expected){
 const mon=createPerformanceMonitor(5),a=make(true,mode,mon);assert(a.run());event(a);a.timeout();
 const o=mon.snapshot().opponent;assert.equal(o.counts[expected],1);assert.equal(Object.values(o.counts).reduce((x,y)=>x+y,0),1);assert.equal(o.wall.n,1);assert.equal(a.status().terminations,1);
 return [a,o];
}
let [a,o]=run('normal',a=>a.reply(good),'accepted');assert.deepEqual({...a.status().committed,playLog:good.playLog},good);assert.deepEqual(a.status().committed.playLog,good.playLog.map(p=>({...p,verifiedRusher:null,verifiedPasser:null,verifiedTarget:null,verifiedNoTarget:false})));assert.equal(o.acceptedWall.max,100);assert.equal(o.compute.max,40);assert.equal(o.snaps.max,2);assert(!a.e.opponentPhysicsFallback);
[a,o]=run('normal',a=>a.timeout(),'timeout');assert.equal(a.e.opponentPhysicsFallbackReason,'timeout');assert.equal(o.wall.max,4500);assert.equal(o.acceptedWall,null);assert.equal(a.status().committed.source,'statistical');
[a,o]=run('normal',a=>a.error(),'worker-error');assert.equal(a.e.opponentPhysicsFallbackReason,'worker-error');
[a,o]=run('normal',a=>a.reply({...good,duration:999}),'invalid-receipt');assert.equal(a.e.opponentPhysicsFallbackReason,'invalid-receipt');
[a,o]=run('normal',a=>a.reply(null,false),'worker-error');assert.equal(a.e.opponentPhysicsFallbackReason,'worker-error');
[a,o]=run('mismatch',a=>a.reply(good),'state-mismatch');assert.equal(a.status().committed.source,'statistical');assert.equal(o.acceptedWall,null);
[a,o]=run('normal',a=>{a.stale();a.reply(good)},'abandoned');assert.equal(a.status().doneCalls,0);
[a,o]=run('unused',a=>a.reply(good),'unused');assert.equal(a.status().doneCalls,1);
const mon=createPerformanceMonitor(3);a=make(false,'normal',mon);assert(!a.run());assert.equal(mon.snapshot().opponent.wall,null);
for(let i=0;i<8;i++)mon.recordOpponent('accepted',i+1,i,3);assert.equal(mon.snapshot().opponent.acceptedWall.n,3);assert.equal(mon.snapshot().opponent.counts.accepted,8);mon.snapshot().opponent.counts.accepted=12;assert.equal(mon.snapshot().opponent.counts.accepted,8);mon.reset();assert.equal(mon.snapshot().opponent.wall,null);assert(Object.values(mon.snapshot().opponent.counts).every(v=>v===0));
console.log('Opponent latency: genuine accepted receipt, timeout/error/invalid/mismatch, abandoned/unused, single accounting, disabled mode, bounded/reset PASS');
