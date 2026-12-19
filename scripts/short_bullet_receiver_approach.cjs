'use strict';
// Offline counterfactual: remove only the second (receiver-side) target
// offset after a clean short bullet. Never change launch, defender AI or odds formulas.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {fixture}=require('./open_pocket_audit.cjs');
const root=path.join(__dirname,'..');
const src=fs.readFileSync(path.join(root,'engine/simulation-worker.js'),'utf8');
const line='if(remaining<.20&&routeSpeed>3){let dx=';
const variant='if(remaining<.20&&routeSpeed>3&&!(cleanWindow&&!extended&&e.type===\'bullet\')){let dx=';
assert.equal(src.split(line).length,2);
const use=code=>{const module={exports:{}};new Function('module',code)(module);return module.exports;};
const stock=use(src),test=use(src.replace(line,variant));
function compare(inputs){
 const stats={n:0,controls:0,eligible:0,changed:0,better:0,worse:0,basePicks:0,testPicks:0,cleanLost:0,pairedArrival:0,reachDelta:0,separationDelta:0,closedBeforeAfter:0,openBeforeAfter:0,lateBeforeAfter:0};
 const examples=[];
 for(const input of inputs)for(const release of [.82,1.19,1.74]){
  const job={kind:'throw-probe',release,diagnostics:true},p=stock.calculateSimulation(input,job),q=test.calculateSimulation(input,job);
  assert.deepEqual({...p,candidates:[]},{...q,candidates:[]});
  assert.equal(p.candidates.length,q.candidates.length);
  for(let i=0;i<p.candidates.length;i++){
   const a=p.candidates[i],b=q.candidates[i],d=a.diagnostics,e=b.diagnostics,x=d.actualAttempt,y=e.actualAttempt;
   stats.n++;
   assert.deepEqual([a.offTarget,d.targetDepth,d.travel,d.executionChance,d.releaseSeparation],[b.offTarget,e.targetDepth,e.travel,e.executionChance,e.releaseSeparation]);
   const gate=a.type==='bullet'&&input.difficulty>1.05&&!input.extended&&d.pressure>=2.5&&d.targetDepth>=0&&d.targetDepth<=18&&d.releaseSeparation>=3;
   if(!gate){stats.controls++;assert.deepEqual(a,b);continue;}
   stats.eligible++;
   if(a.offTarget)assert.deepEqual([a.result,a.contact,x],[b.result,b.contact,y]);
   stats.changed+=JSON.stringify(a)!==JSON.stringify(b);
   stats.basePicks+=a.result==='INTERCEPTION';stats.testPicks+=b.result==='INTERCEPTION';
   if(x&&y){
    stats.pairedArrival++;stats.reachDelta+=y.reach-x.reach;stats.separationDelta+=y.separation-x.separation;
    stats.closedBeforeAfter+=(y.separation<1.4)-(x.separation<1.4);
    stats.openBeforeAfter+=(y.separation>=3)-(x.separation>=3);
    stats.lateBeforeAfter+=y.elapsed>x.elapsed+1e-8;
    if(!a.offTarget&&x.separation>=4.5&&x.reach<=.74&&a.result==='COMPLETE'&&b.result!=='COMPLETE')stats.cleanLost++;
   }
   const delta=(b.result==='COMPLETE')-(a.result==='COMPLETE');stats.better+=delta===1;stats.worse+=delta===-1;
   if(delta&&examples.length<12)examples.push({seed:input.seedPlay,concept:input.s[0],coverage:input.s[5],receiver:a.receiver,release,old:[a.result,d.deadReason,x],test:[b.result,e.deadReason,y]});
  }
 }
 return {inputs:inputs.length,stats,examples};
}
if(process.argv[2])console.log(JSON.stringify({DailyFive:true,...compare(JSON.parse(fs.readFileSync(process.argv[2],'utf8')))}));
else for(const seed of [31269027,726100831]){
 const inputs=Array.from({length:54},(_,i)=>{
  const x=fixture(i,seed);
  if(i%15===5)x.difficulty=1;
  if(i%9===4){x.extended=true;x.ex=.6;x.side=i%2?1:-1;x.scenarioInfo.playerRollout=true;}
  if(i%6===1)x.s[6][1]=[[-10,-1.5],[-10,6],[5,6]];
  if(i%6===2)x.s[6][2]=[[8,-1.5],[8,7],[17,8]];
  return x;
 });
 console.log(JSON.stringify({seed,...compare(inputs)}));
}
