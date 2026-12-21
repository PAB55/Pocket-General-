'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const file=require.resolve('../engine/simulation-worker.js'),raw=fs.readFileSync(file,'utf8');
const {fixture}=require('./open_pocket_audit.cjs');
const live=fs.readFileSync(require.resolve('../index.html'),'utf8');
const mark='actualAttempt:actual.catchAttempt??null';
assert.equal(raw.split(mark).length,2);
const inst={exports:{}};
new Function('module',raw.replace(mark,'renderEvent:actual,physicsBall:visibleBall(actual,actual.catchAttempt?.elapsed??actual.passContact?.at??0),'+mark))(inst);
const stock=require(file).calculateSimulation,probe=inst.exports.calculateSimulation;
function get(name){
 const a=live.indexOf('function '+name+'('),b=live.indexOf('\nfunction ',a+1);
 assert(a>=0&&b>a,name);
 return live.slice(a,b);
}
const render=new Function(`const cl=(x,a,b)=>Math.max(a,Math.min(b,x)),mix=(a,b,u)=>a+(b-a)*u,DT=1/60;
 const P=(x,z)=>({x,z}),project=({x,z})=>({x:x*8,y:200-z*8,k:1.25,visible:true});
 const frameAt=()=>{throw Error('contact must use actual flight frames');};
 let helmet=false; const lens=x=>{helmet=x;};
 `+['interpolateFrame','ballAt','visibleBall','flightSample','screenBall','eventPose','recordedCatchHeight','actualPassExplanation','filmContactCheckpoint'].map(get).join('\n')+
 'return {lens,project,visibleBall,flightSample,screenBall,eventPose,filmContactCheckpoint}')();
const close=(a,b)=>assert(Math.abs(a-b)<1e-7,[a,b]);
const d=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const counts={choices:0,misses:0,highMisses:0,lowMisses:0,unreached:0,backsTip:0,rushersTip:0,lineBats:0,tipPose:0,interceptions:0,recoveredTips:0};const examples={};
for(let i=0;i<96;i++)for(const release of [.82,1.19,1.55,2.07]){
 const x=fixture(i,321879),job={kind:'throw-probe',release,diagnostics:true};
 const out=probe(x,job);
 assert.deepEqual({...out,candidates:out.candidates.map(({diagnostics:{renderEvent,physicsBall,...diagnostics},...c})=>({...c,diagnostics}))},stock(x,job));
 for(const c of out.candidates){
  const {renderEvent:e,physicsBall}=c.diagnostics,a=e.catchAttempt,p=e.passContact;
  counts.choices++;
  const n=e.airFrames[0].cv.length,pose=(time,key,j,reduced=false)=>render.eventPose(e,time,key,j,n,reduced);
  if(c.result==='INCOMPLETE'&&!p&&!a){
   counts.unreached++;assert.equal(pose(e.end,'rx',e.i).missBlend,0);
   if(!e.deadReason.includes('OUT OF BOUNDS'))assert.equal(render.filmContactCheckpoint(e),null);
   continue;
  }
  if(p?.kind==='tip'){
   assert.equal(pose(e.release+p.at,'rx',e.i).missBlend,0);
   if(e.tipRecovery?.secured){
    const key=p.rusher?'ru':'cv',j=p.rusher?p.defender-n:p.defender;
    const contact=pose(e.release+p.at,key,j),sec=e.release+e.tipRecovery.time;
    assert(contact.tipBlend>.89&&!contact.carry&&!contact.catchBlend);
    assert(!pose(sec,key,j).tipBlend);
    const recovery=e.tipRecovery.offense?pose(sec,'rx',e.i):pose(sec,'cv',e.tipRecovery.defender);
    assert(recovery.catchBlend>.99);
    counts.recoveredTips++;continue;
   }
  }
  const isMiss=c.result==='INCOMPLETE'&&!p&&a, isTip=p?.kind==='tip';
  if(!isMiss&&!isTip&&p?.kind!=='pick')continue;
  const elapsed=isMiss?a.elapsed:p.at,at=e.release+elapsed,checkpoint=render.filmContactCheckpoint(e);
  close(checkpoint.at,at);
  const b=render.visibleBall(e,checkpoint.at-e.release),frame=render.flightSample(e,checkpoint.at);
  close(b.height,physicsBall.height);close(d(b.p,physicsBall.p),0);
  for(const helmet of [false,true]){
   render.lens(helmet);
   const screen=render.screenBall(e,checkpoint.at-e.release),floor=render.project(b.p);
   close(screen.x,floor.x);close(screen.y,floor.y-b.height*(helmet?28:5.1)*floor.k);
  }
  if(isMiss){
   counts.misses++;counts.highMisses+=+(a.height>2.30);counts.lowMisses+=+(a.height<1.15);
   close(d(frame.rx[e.i],b.p),a.reach);
   close(Math.min(...frame.cv.concat(frame.ru).map(q=>d(q,frame.rx[e.i]))),a.separation);
   assert(pose(at,'rx',e.i).missBlend>.84&&!pose(at,'rx',e.i).carry);
   assert.equal(pose(at,'rx',e.i,true).missBlend,0);
   assert.equal(pose(at,'rx',(e.i+1)%5).missBlend,0);
  }else{
   const key=p.rusher?'ru':'cv',j=p.rusher?p.defender-n:p.defender;
   close(d(p.point,b.p),0);
   const gap=d(frame[key][j],b.p);
   assert(gap<=(p.rusher?.85:1.05)+1e-7);
   const recordedPose=pose(at,key,j);
   if(isTip){
    const id=p.rusher?'rushersTip':'backsTip';counts[id]++;counts.lineBats+=+(p.rusher&&p.nearLine);
    counts.tipPose+=+(recordedPose.tipBlend>0);
    assert(recordedPose.tipBlend>.89&&!recordedPose.carry&&!recordedPose.catchBlend&&!recordedPose.missBlend);
    assert(!pose(at,key,j,true).tipBlend);
    assert(!pose(at,key,(j+1)%frame[key].length).tipBlend);
    assert(!pose(at+.2,key,j).tipBlend);
    examples[id]??={i,release,receiver:e.i,type:e.type,at,defender:p.defender,ballToDefender:gap,pose:recordedPose};
   }else{counts.interceptions++;assert(recordedPose.catchBlend>.99);}
  }
 }
}
for(const key of ['misses','highMisses','unreached','backsTip','rushersTip','lineBats','interceptions'])assert(counts[key]>0,key);
console.log(JSON.stringify({counts,examples},null,2));
