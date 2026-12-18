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
const candidateSource=source.replace(needle,patch+needle);
function continuity(s){
 const memory='contacted=new Set(),assisted=cover3FlightPreview?new Set():null;';
 const start='     let best=null;\n     for(const level of [2.95,2.6,2.2,1.85])';
 const reach='if(d<=reach+.55){best=aim;break;}';
 const use='if(best){assisted.add(i);target=P(mix(target.x,best.x,.55),mix(target.z,best.z,.55));}';
 for(const n of [memory,start,reach,use])assert.equal(s.split(n).length,2);
 return s.replace(memory,memory+'const pursuitCoast=assisted?new Map():null;')
  .replace(start,'     let best=null,coast=null;const held=pursuitCoast.get(i);\n     for(const level of [2.95,2.6,2.2,1.85])')
  .replace(reach,'if(d<=reach+.55){best=aim;break;}if(!coast&&held?.lead===lead.j&&k-held.tick<=6&&d<=reach+.71)coast=aim;')
  .replace(use,'if(best)pursuitCoast.set(i,{lead:lead.j,tick:k});if(best||coast){assisted.add(i);target=P(mix(target.x,(best||coast).x,.55),mix(target.z,(best||coast).z,.55));}');
}
const heldOut=new Function(continuity(source)+'\nreturn calculateSimulation;')();
const knownCoast=new Function(continuity(candidateSource)+'\nreturn calculateSimulation;')();
const experimental=new Function(candidateSource+'\nreturn calculateSimulation;')();
const {createLab}=require('./physics_self_play.cjs'),{createDiverseLab}=require('./diverse_physics_lab.cjs'), lab=createDiverseLab(fs.readFileSync(path.join(__dirname,'../index.html'),'utf8'),stock,createLab);
const known=require('../docs/cover3-early-bail-results.json').deepChanged;
const replay=process.argv.includes('--known');
const splits=replay?['early-drop-be9a','early-drop-bff3']:['coast-frozen-3d19','coast-frozen-7af3'], result={controls:0,fixtures:0,groups:{},deepChanged:[],known:[]};
const row=k=>result.groups[k]??={n:0,baseComplete:0,trialComplete:0,basePick:0,trialPick:0,lostOpen:0,lost:0,gained:0,changedOutcome:0};
function score(k,a,b,open){
 const m=row(k);m.n++;
 m.baseComplete+=a.result==='COMPLETE';m.trialComplete+=b.result==='COMPLETE';
 m.basePick+=a.result==='INTERCEPTION';m.trialPick+=b.result==='INTERCEPTION';
 m.lost+=a.result==='COMPLETE'&&b.result!=='COMPLETE';m.gained+=b.result==='COMPLETE'&&a.result!=='COMPLETE';
 m.lostOpen+=open&&a.result==='COMPLETE'&&b.result!=='COMPLETE';m.changedOutcome+=a.result!==b.result;
}
const releases=[2.15,2.45,2.75,3.05],families=['corner','post','other','go'];
for(const split of splits)for(let i=0;i<(replay?156:208);i++){
 if(replay&&!known.some(x=>x.split===split&&x.i===i))continue;
 const family=families[i%4],side=i%8<4?-1:1,x=side*(15+((i/8|0)%7)*.85);
 const v=lab.input(lab.scenario(split+':'+i,true),'Cover 3');
 Object.assign(v,{difficulty:1.13,campaign:false,practiceCoverThree:true,cover3FlightPreview:true,mir:1,eyes:[]});
 const variant=structuredClone(v);
 if(family!=='other'){
  const xx=family==='post'?-side*11:family==='corner'?side*25.2:x;
  variant.s[6][0]=[[x,0],[x,10+(i/4|0)%5],[xx,38],[xx,56]];
 }
 const a=variant,b={...variant,auditEarlyBail:true};
 const job={kind:'throw-probe',release:releases[(i/4|0)%4],diagnostics:true};
 const orig=stock.calculateSimulation(a,job),trial=heldOut(a,job);
 if(replay){
  const early=experimental(b,job),coast=knownCoast(b,job);
  for(const witness of known.filter(x=>x.split===split&&x.i===i)){
   const get=x=>x.candidates.find(p=>p.receiver===witness.receiver&&p.type===witness.type).result;
   assert.equal(get(orig),witness.base);assert.equal(get(early),witness.trial);
   result.known.push({...witness,coastWithCurrent:get(trial),coastWithEarly:get(coast)});
  }
  continue;
 }
 result.fixtures++;
 assert.equal(orig.available,trial.available);
 assert.equal(orig.limit,trial.limit);
 for(const [j,o] of orig.candidates.entries()){
  const t=trial.candidates[j];assert.equal(o.type,t.type);assert.equal(o.receiver,t.receiver);assert.equal(o.diagnostics.targetDepth,t.diagnostics.targetDepth);
  const depth=o.diagnostics.targetDepth;
  if(depth>=30&&o.result!==t.result){
   result.deepChanged.push({split,i,family,receiver:o.receiver,type:o.type,base:o.result,trial:t.result});
  }
  const band=depth<15?'lt15':depth<30?'15to30':'30plus';
  score(split+'/fixed/'+(o.receiver===0?family:'otherReceiver')+'/'+band,o,t,o.diagnostics.releaseSeparation>=4.5);
 }
 if(i%3===0){
  const agent={kind:'agent-snap',policy:i%2?'vertical':'late',diagnostics:true};
  const s=stock.calculateSimulation(a,agent),r=heldOut(a,agent);
  score(split+'/cpu/'+((s.intendedAir??0)>=30?'30plus':'lt30'),s,r,s.separation>=4.5);
 }
 if(i%13===0){
  const c={...variant,cover3FlightPreview:false};
  assert.deepEqual(stock.calculateSimulation(c,job),heldOut(c,job));result.controls++;
 }
 if(i%17===0){
  const c=lab.input(lab.scenario(split+':control:'+i,true),'Cover 2');
  assert.deepEqual(stock.calculateSimulation(c,job),heldOut({...c,cover3FlightPreview:true,practiceCoverThree:true},job));result.controls++;
 }
}
console.log(JSON.stringify({workerSHA256:crypto.createHash('sha256').update(source).digest('hex'),...result},null,2));
