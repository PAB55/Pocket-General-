'use strict';
// Isolated prospective movement test. Delayed observations only; no release, outcome or future route.
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path'),crypto=require('node:crypto');
const file=path.join(__dirname,'../engine/simulation-worker.js'), source=fs.readFileSync(file,'utf8'), stock=require(file);
const patch=`
 if(input.auditEarlyBail===true&&cover3FlightPreview&&deep&&Math.abs(base.x)>=15&&difficulty>1.05&&!calledRun&&!extended&&passStyle==='standard'&&time>.46&&time<1.85&&goal()>28){
   const direction=Math.sign(base.x), older=sim[Math.max(0,j-Math.round((recognition+.24)/DT))].rx;
   const r=recognized.find((a,k)=>{const b=priorRecognized[k],c=older[k];return !isBlocker(k)&&a.x*direction>14&&a.z>=2.2&&a.z<=14&&b.z-c.z>.53&&a.z-b.z>.63&&Math.abs(a.x-c.x)<.62&&Math.abs(a.x-base.x)<10&&b.x*direction>13;});
   if(r){
     const weight=cl((time-.46)/.24,0,1)*cl((1.85-time)/.30,0,1);
     target=P(target.x,cl(target.z+weight*Math.max(0,r.z+7.25-target.z),.8,goal()+6));
   }
 }
`;
const needle='move(p,target,speed,acc*(scenarioInfo?.tracking?1:snapAcceleration(time,.55,.32)));';
assert.equal(source.split(needle).length,2);
let traced=[];
const candidateSource=source.replace(needle,patch+needle);
const keys=['const threat=r&&','     if(best){assisted.add(i);'];
for(const k of keys)assert.equal(candidateSource.split(k).length,2);
let tracePass=-1;
const div='const forecast=resolvePassFlight(make(),true),actual=resolvePassFlight(make());';
assert.equal(candidateSource.split(div).length,2);
const ts=candidateSource.replace(div,'mark();'+div).replace(keys[0],`if(!forecast)tap({t:elapsed,i,primary:primary?.i,lead:lead?.j,gap:r?dist(r,anchor):null,leverage:r?anchor.z-r.z:null,error:lead?.error,difference:ranked[1]?.error-lead?.error,forward:lead?.forward,z:r?.z});
`+keys[0]).replace(keys[1],`if(best&&!forecast)tap({t:elapsed,i,accepted:true});
`+keys[1]);
const reachNeedle='if(d<=reach+.55){best=aim;break;}';
assert.equal(ts.split(reachNeedle).length,2);
const captureSource=ts.replace(reachNeedle,'if(!forecast)tap({t:elapsed,i,level,margin:reach+.55-d});'+reachNeedle);
const capture=new Function('tap','mark',captureSource+'\nreturn calculateSimulation;')(row=>traced.push({...row,passIndex:tracePass}),()=>tracePass++);
const selected=require('../docs/cover3-early-bail-results.json').deepChanged;
const log=[];
const experimental=new Function(candidateSource+'\nreturn calculateSimulation;')();
const flightNeedle='assisted=cover3FlightPreview?new Set():null';
assert.equal(candidateSource.split(flightNeedle).length,2);
const withoutFlight=new Function(candidateSource.replace(flightNeedle,'assisted=null')+'\nreturn calculateSimulation;')();
const {createLab}=require('./physics_self_play.cjs'),{createDiverseLab}=require('./diverse_physics_lab.cjs'), lab=createDiverseLab(fs.readFileSync(path.join(__dirname,'../index.html'),'utf8'),stock,createLab);
const splits=['early-drop-be9a','early-drop-bff3'], result={controls:0,fixtures:0,groups:{},deepChanged:[]};
const row=k=>result.groups[k]??={n:0,baseComplete:0,trialComplete:0,basePick:0,trialPick:0,lostOpen:0,lost:0,gained:0,changedOutcome:0};
function score(k,a,b,open){
 const m=row(k);m.n++;
 m.baseComplete+=a.result==='COMPLETE';m.trialComplete+=b.result==='COMPLETE';
 m.basePick+=a.result==='INTERCEPTION';m.trialPick+=b.result==='INTERCEPTION';
 m.lost+=a.result==='COMPLETE'&&b.result!=='COMPLETE';m.gained+=b.result==='COMPLETE'&&a.result!=='COMPLETE';
 m.lostOpen+=open&&a.result==='COMPLETE'&&b.result!=='COMPLETE';m.changedOutcome+=a.result!==b.result;
}
const releases=[2.15,2.45,2.75,3.05],families=['corner','post','other','go'];
for(const split of splits)for(let i=0;i<156;i++){
 if(!selected.some(r=>r.split===split&&r.i===i))continue;
 const family=families[i%4],side=i%8<4?-1:1,x=side*(15+((i/8|0)%7)*.85);
 const v=lab.input(lab.scenario(split+':'+i,true),'Cover 3');
 Object.assign(v,{difficulty:1.13,campaign:false,practiceCoverThree:true,cover3FlightPreview:true,mir:1,eyes:[]});
 const variant=structuredClone(v);
 if(family!=='other'){
  const xx=family==='post'?-side*11:family==='corner'?side*25.2:x;
  variant.s[6][0]=[[x,0],[x,10+(i/4|0)%5],[xx,38],[xx,56]];
 }
 const a=variant,b={...variant,auditEarlyBail:true};
 const job={kind:'throw-probe',release:releases[(i/4|0)%4],diagnostics:true,evidence:true};
 const orig=stock.calculateSimulation(a,job),trial=experimental(b,job);
 for(const [arm,inp,expect] of [['base',a,orig],['trial',b,trial]]){
  traced=[];tracePass=-1;assert.deepEqual(capture(inp,job),expect);
  for(const witness of selected.filter(r=>r.i===i&&r.split===split)){
   // throw-probe resolves forecast then actual in receiver/type order. Index traces at release of each actual pass.
   const index=expect.candidates.findIndex(c=>c.receiver===witness.receiver&&c.type===witness.type);
   const events=traced.filter(x=>x.passIndex===index);
   log.push({arm,...witness,contact:expect.candidates[index].contact,opportunities:expect.candidates[index].evidence,first:events.find(x=>!x.accepted&&x.i===x.primary),firstAccepted:events.find(x=>x.accepted),events});
  }
 }
 result.fixtures++;
 assert.equal(orig.available,trial.available);
 assert.equal(orig.limit,trial.limit);
 let flightA,flightB;
 for(const [j,o] of orig.candidates.entries()){
  const t=trial.candidates[j];assert.equal(o.type,t.type);assert.equal(o.receiver,t.receiver);assert.equal(o.diagnostics.targetDepth,t.diagnostics.targetDepth);
  const depth=o.diagnostics.targetDepth;
  if(depth>=30&&o.result!==t.result){
   flightA??=withoutFlight(a,job);flightB??=withoutFlight(b,job);
   result.deepChanged.push({split,i,family,receiver:o.receiver,type:o.type,base:o.result,trial:t.result,baseNoFlight:flightA.candidates[j].result,trialNoFlight:flightB.candidates[j].result});
  }
  const band=depth<15?'lt15':depth<30?'15to30':'30plus';
  score(split+'/fixed/'+(o.receiver===0?family:'otherReceiver')+'/'+band,o,t,o.diagnostics.releaseSeparation>=4.5);
 }
 if(i%3===0){
  const agent={kind:'agent-snap',policy:i%2?'vertical':'late',diagnostics:true,evidence:true};
  const s=stock.calculateSimulation(a,agent),r=experimental(b,agent);
  score(split+'/cpu/'+((s.intendedAir??0)>=30?'30plus':'lt30'),s,r,s.separation>=4.5);
 }
 if(i%13===0){
  const c={...variant,cover3FlightPreview:false};
  assert.deepEqual(stock.calculateSimulation(c,job),experimental({...c,auditEarlyBail:true},job));result.controls++;
 }
 if(i%17===0){
  const c=lab.input(lab.scenario(split+':control:'+i,true),'Cover 2');
  assert.deepEqual(stock.calculateSimulation(c,job),experimental({...c,auditEarlyBail:true,cover3FlightPreview:true,practiceCoverThree:true},job));result.controls++;
 }
}
console.log(JSON.stringify({workerSHA256:crypto.createHash('sha256').update(source).digest('hex'),...result,log},null,2));
