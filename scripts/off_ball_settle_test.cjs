'use strict';
const fs=require('fs'),assert=require('node:assert/strict'),W=require('../engine/simulation-worker'),data=require('../data/diagnostics/off-ball-settle-v1.json');
const browser=fs.readFileSync(require.resolve('../index.html'),'utf8'),worker=fs.readFileSync(require.resolve('../engine/simulation-worker.js'),'utf8');
const flag="scenarioInfo?.offBallSettleShadow!==false";assert(browser.includes(flag)&&worker.includes(flag));
function metrics(r,c){
 const ix=(c.offBall+1)*2,start=Math.round((c.release+c.arrival)*r.hz),end=Math.round(r.play.arrival*r.hz);
 let travel=0,rev=0,prev=null;
 for(let k=start+1;k<=end;k++){
  const x=r.positions[k*44+ix]-r.positions[(k-1)*44+ix],z=r.positions[k*44+ix+1]-r.positions[(k-1)*44+ix+1];
  travel+=Math.hypot(x,z);if(prev&&prev[0]*x+prev[1]*z<-.0001/(r.hz*r.hz))rev++;prev=[x,z];
 }
 return {travel,rev};
}
for(const c of data.cases){
 const job={kind:'render-pass-timeline',receiver:c.receiver,type:c.type,releaseTick:Math.round(c.release*60)};
 const a=W.calculateSimulation({...c.input,scenarioInfo:{...c.input.scenarioInfo,offBallSettleShadow:false}},job),b=W.calculateSimulation(c.input,job);
 assert.equal(a.contactTime,b.contactTime);assert.deepEqual(a.play,b.play);assert.equal(a.limit,b.limit);
 assert.deepEqual(a.positions.slice(0,Math.round(c.release*60)*44),b.positions.slice(0,Math.round(c.release*60)*44));
 const pre=metrics(a,c),post=metrics(b,c);assert(pre.rev>=5&&post.rev<=2&&post.travel<pre.travel*.1,{seed:c.seed,pre,post});
 const disabled=W.calculateSimulation({...c.input,scenarioInfo:{...c.input.scenarioInfo,settleBrake:false}},job),both=W.calculateSimulation({...c.input,scenarioInfo:{...c.input.scenarioInfo,settleBrake:false,offBallSettleShadow:false}},job);assert.deepEqual(disabled,both);
 console.log(c.seed,c.team,c.coverage,c.type,pre,post,b.play.result,b.play.gain);
}
console.log('Four actual off-ball route receipts through pass flight, pre-release identical, result and yards exact, bounded existing settle flag, movement no longer oscillates.');
