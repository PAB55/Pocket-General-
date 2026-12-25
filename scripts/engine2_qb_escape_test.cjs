'use strict';
const assert=require('node:assert/strict');
const api=require('../engine/engine2-timeline'),control=require('../engine/engine2-qb-play'),drive=require('../engine/engine2-qb-drive'),worker=require('../engine/simulation-worker');
const render=(input,job={kind:'render-timeline'})=>worker.calculateSimulation(input,job);
assert.equal(control.escape(.49,3,1),null);
assert.equal(control.escape(3,3,1),null);
assert.equal(control.escape(1,3,2),null);
assert.equal(control.throwAway(1,3,6.5),null);
assert.equal(control.throwAway(1,3,-6.5),null);
let state=drive.start(),frames=0,moveCount=0,changedRoutes=0,escaped=0,passCount=0,throwaways=0,clearDiscards=0,abstractDiscards=0,sacks=0,lateSacks=0,steps=0;
for(let rep=0;rep<6;rep++){
 const input=drive.input(state,api.demoInput),flat=render(input);
 const prefix=(a,b,n)=>assert.deepEqual(a.positions.slice(0,n*44),b.positions.slice(0,n*44));
 assert.throws(()=>render(input,{kind:'render-timeline',escape:{direction:1,tick:Math.ceil(flat.limit*60)}}),/closed/);
 for(const tick of [60,90,140]){
  if(tick/60>=flat.limit)continue;
  for(const dir of [-1,0,1]){
   const job=control.escape(tick/60,flat.limit,dir),branch=render(input,job);
   prefix(branch,flat,tick+1);frames+=tick+1;moveCount++;
   assert.doesNotThrow(()=>api.createTimeline(branch));
   const measure=tick+25;
   if(measure/60<Math.min(flat.limit,branch.limit)){
    const p=measure*44;
    if(dir){
     assert(dir*branch.positions[p]>1);
     if(branch.positions.slice(p+2,p+12).some((v,j)=>Math.abs(v-flat.positions[p+2+j])>.01))changedRoutes++;
    }else{
     assert.equal(branch.positions[p],0);
     assert(branch.positions[p+1]>flat.positions[p+1]+.3);steps++;
    }
   }
   const end=render(input,{...control.expire(branch.limit),escape:job.escape});
   if(branch.contactTime!==null){assert.equal(end.play.result,'SACK');assert.equal(end.limit,branch.limit);sacks++;}
   const out=Array.from({length:branch.positions.length/44},(_,i)=>i).find(i=>i/60<branch.limit&&Math.abs(branch.positions[i*44])>6.51);
   if(dir&&out===undefined&&branch.contactTime!==null&&tick===140)lateSacks++;
   if(dir&&branch.limit>flat.limit)escaped++;
   const release=tick+35,choice=control.select(release/60,branch.limit,1);
   if(choice){
    const throwJob=control.pass(choice,'bullet'),actual=render(input,{...throwJob,escape:job.escape});
    const kernel=render({...input,extended:true,ex:tick/60,side:dir,scenarioInfo:{...input.scenarioInfo,...(dir?{playerRollout:true}:{})}},throwJob);
    assert.deepEqual(actual,kernel,'Interactive pass must use the actual movement kernel');
    prefix(actual,branch,release+1);frames+=release+1;passCount++;
   }
   assert.throws(()=>render(input,{kind:'render-pass-timeline',type:'away',receiver:null,releaseTick:tick,escape:job.escape}),/tackle box/);
   if(out!==undefined&&dir){
    const away=render(input,{...control.throwAway(out/60,branch.limit,branch.positions[out*44]),escape:job.escape}),replay=api.createPlayTimeline(away);
    assert.equal(away.play.result,'THROW AWAY');
    assert.equal(replay.possessionAt(replay.limit),'dead');
    const b=replay.createBall();replay.sampleBallInto(replay.limit,b);
    if(away.play.reason.includes('CLEAR LOFT')){
     assert.equal(replay.possessionAt((away.play.release+away.play.arrival)/2),'flight');
     assert(away.play.arrival-away.play.release>=1.75-1e-8);
     assert(Math.abs(b[0])>=80/3&&b[1]>0,'Ball must clear the sideline beyond the line of scrimmage');clearDiscards++;
    }else{
     assert.match(away.play.reason,/FLIGHT UNMODELED/);
     assert.equal(away.play.arrival,away.play.release);assert(Math.abs(b[0])<80/3,'Unsupported contact does not draw a fictitious flight');abstractDiscards++;
    }
    prefix(away,branch,out+1);
    const next=drive.after(state,away.play);
    assert.equal(next.spot,state.spot);assert.equal(next.plays,state.plays+1);
    assert.equal(next.ending,state.down===4?'TURNOVER ON DOWNS':null);
    throwaways++;
   }
  }
 }
 state={...state,spot:rep<4?35+rep*10:96,down:rep%4+1,need:rep<4?6:4,plays:state.plays+1};
}
assert(moveCount>30&&escaped>10&&passCount>20&&throwaways>10&&clearDiscards>0&&abstractDiscards>0&&sacks>20&&lateSacks>0&&steps>5&&changedRoutes>10);
console.log({moveCount,frames,steps,changedRoutes,escaped,passCount,throwaways,clearDiscards,abstractDiscards,sacks,lateSacks});
