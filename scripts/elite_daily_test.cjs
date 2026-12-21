'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
function verify(source){
 const get=n=>{let i=source.indexOf('function '+n+'('),j=source.indexOf('\n}',i);if(i<0||j<0)throw Error(n);return source.slice(i,j+2);};
 const clock=new Function(get('eliteClock')+';return eliteClock;')();
 assert.equal(clock(500,{deadline:null}).kind,'ready');
 let s={start:1000,deadline:11000,timeouts:1};
 assert(clock(3999,s).preview);assert(!clock(4000,s).preview);assert.equal(clock(6000,s).seconds,5);assert.equal(clock(11000,s).kind,'timeout');
 s.timeouts=0;s.deadline=21000;assert(!clock(12000,s).preview);assert.equal(clock(21000,s).kind,'delay');
 const run=new Function('direct','closed','available',`let phase='live',pick=-1,t=1.25,release=0,physicsPending=false,pendingRunMesh=null,pendingSnapAction=null,helmet=false,manualQBLocked=()=>false,queueSnapAction=()=>false,focusPlay=()=>false,ids=['X','H','Y','Z','RB'],raf=0,log=[],window={PGPerf:{pause(){}}},root={dataset:{}},isBlocker=()=>false,pocketClosed=()=>closed,closePocket=()=>log.push('closed'),availableReceiver=()=>available,directThrowMode=()=>direct,refreshReceiverSelection=()=>log.push('refresh'),msg=()=>{},safeHistory=String,receiverDisplayName=i=>ids[i],routeName=()=> 'dig',cancelAnimationFrame=()=>log.push('cancel'),pauseFrameTelemetry=()=>log.push('pause'),targets=()=>{},adjustButtons=()=>{},actions=()=>{},draw=()=>{},document={createElement:()=>({setAttribute(){}})},$=()=>({children:[]});
 `+get('choose')+`\nchoose(2);return {phase,pick,release,log};`);
 let a=run(true,false,true);assert.equal(a.phase,'live');assert.equal(a.pick,2);assert.equal(a.release,0);assert(!a.log.includes('cancel')&&!a.log.includes('pause'));let b=run(false,false,true);assert.equal(b.phase,'choose');assert.equal(b.release,1.25);assert.deepEqual(b.log.filter(v=>v==='cancel'||v==='pause'),['cancel','pause']);assert(run(true,true,true).log.includes('closed'));assert.equal(run(true,false,false).pick,-1);
 assert(source.includes('down:4,need:7,spot:75'));assert(source.includes('e.score-=e.delayPenalty'));const release=new Function('pending','closed','eligible',`let phase='live',pick=2,t=1.25,release=0,physicsPending=pending,manualQBLocked=()=>false,queueSnapAction=()=>false,raf=0,log=[],sync=()=>{t=2.5;log.push('sync')},pocketClosed=()=>closed,closePocket=()=>log.push('closed'),availableReceiver=()=>eligible,refreshReceiverSelection=()=>{},msg=()=>{},cancelAnimationFrame=()=>log.push('cancel'),throwBall=type=>log.push(type);`+get('releaseSelected')+`\nreleaseSelected('bullet');return {phase,release,pick,log};`);
 let c=release(false,false,true);assert.equal(c.release,2.5);assert.equal(c.phase,'choose');assert(c.log.includes('bullet'));assert(release(false,true,true).log.includes('closed'));assert.equal(release(false,false,false).pick,-1);assert.equal(release(true,false,true).log.length,0);
 const money=new Function(get('eliteMoneyResult')+';return eliteMoneyResult;')();
 assert.equal(money({result:'COMPLETE',gain:25,end:9},7,25,8).label,'GO-AHEAD TOUCHDOWN');
 assert.equal(money({result:'COMPLETE',gain:10,end:5},7,25,8).label,'DRIVE STILL ALIVE');
 assert.equal(money({result:'COMPLETE',gain:10,end:9},7,25,8).label,'TIME EXPIRED');
 assert.equal(money({result:'INTERCEPTION',gain:10,end:2},7,25,8).label,'TURNOVER ON DOWNS / POSSESSION LOST');
 return {clockCases:7,selectionCases:4,liveReleaseCases:4,moneySnapCases:4,penaltyWired:true};
}
module.exports=verify;
if(require.main===module)console.log(verify(fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8')));
