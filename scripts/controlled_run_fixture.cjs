'use strict';
// Keep the original controlled geometry and assert current main/worker parity
// on exactly the same frames, before and after moving defenders out of the lane.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const worker=require('../engine/simulation-worker'),demo=require('../engine/engine2-timeline');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const source=read('index.html'),{get,liveReference}=require('./live_run_reference.cjs')(source,read('engine/simulation-worker.js'));
const start=source.indexOf('const runConcepts='),end=source.indexOf('\n};',start)+3;
const runConcepts=new Function(source.slice(start,end)+';return runConcepts;')();
const {routeFor,coverageLayout}=new Function('const cl=(x,a,b)=>Math.max(a,Math.min(b,x));'+get('routeFor')+'\n'+get('coverageLayout')+';return {routeFor,coverageLayout};')();
function fixture(kind,spot,mobile,calledRun=null){
 const input=demo.demoInput(0,123);
 input.s=['TEST','1st',10,spot,3.4,'Cover 3',['go','dig','cross','hitch','flat'].map((name,i)=>routeFor(name,[-23,-10,8,23,4][i],i===4?-5:0,1,10,100-spot,i)),coverageLayout('Cover 3',4)];
 input.PROFILES.QB[6]=mobile;input.RECEIVERS=['X','H','Y','Z','RB'].map((name,i)=>[name,3,65,8,0,i===4?10.2:i===2?8.7:9.5]);input.passStyle=kind==='SCRAMBLE'?'standard':'rpo';input.calledRun=calledRun;input.blockRatings=Array(5).fill(0);
 const ref=liveReference(input),DT=1/60;
 function meshTime(){for(let j=Math.ceil(.35/DT);j*DT<=Math.min(.85,ref.limit);j++){const t=j*DT,p=ref.route(4,t),q=ref.qb(t);if(Math.hypot(p.x-q.x,p.z-q.z)<=1.25)return t;}return null;}
 const run=event=>{
  const fromMain=ref.runAfterCatch({...event});
  const fromWorker=worker.calculateSimulation(input,{kind:'run',timeline:worker.packSimulation(ref),event});
  assert.deepEqual(fromMain,fromWorker,'Controlled run main/worker parity');
  return fromMain;
 };
 const openField=()=>{for(const f of ref.sim){f.cv=f.cv.map((p,i)=>({x:i%2?23:-23,z:-9-i*.3}));f.ru=f.ru.map((p,i)=>({x:i%2?19:-19,z:-8-i*.4}));}};
 return {run,openField,meshTime,firstRBStep:()=>ref.route(4,7/60).x-ref.route(4,0).x};
}
function verifyStats(){
 const stats=new Function('const cl=(x,a,b)=>Math.max(a,Math.min(b,x));let s=["TEST","1st",10,20],extended=false,eyes=[],hot={},motionLog=[],aud=0,protectionChanged=false;const goal=()=>100-s[3];'+['blankStats','recordStats','gameRating'].map(get).join('\n')+';return {blankStats,recordStats,gameRating};')();
 let stat=stats.blankStats(),prior=stats.gameRating(stat);
 stats.recordStats(stat,{i:-1,result:'QB RUN',gain:5,score:80});stats.recordStats(stat,{i:-1,result:'SCRAMBLE',gain:3,score:60});stats.recordStats(stat,{i:-1,result:'HANDOFF',gain:2,score:50});
 assert.equal(stat.rushAtt,3);assert.equal(stat.designedQBAtt,1);assert.equal(stat.scrambleAtt,1);assert.equal(stat.handoffAtt,1);assert.equal(stat.attempts,0);assert.equal(stats.gameRating(stat),prior);
}
module.exports={fixture,runConcepts,verifyStats};
