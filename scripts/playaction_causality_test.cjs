'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),W=require('../engine/simulation-worker'),B=require('../engine/engine2-live-preview');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8'),worker=fs.readFileSync(path.join(__dirname,'../engine/simulation-worker.js'),'utf8');
const end=' buildSim();\n return {sim,limit,contactTime,contactRusher};\n}';
assert.equal(worker.split(end).length,2);
const guardLine='const bounds=zoneBounds[i];target=P(cl(guard.x,bounds.left,bounds.right),Math.min(target.z,1.5));';
assert.equal(worker.split(guardLine).length,2);
const observedWorker=worker.replace('let sim=[],limit=MAX_LIVE','let runKeys=[];let sim=[],limit=MAX_LIVE').replace(guardLine,guardLine+'runKeys.push({j,observedTick,earlier,guardZ:guard.z,previousZ:previousGuard.z,initialZ:init.z,recognition,seenGap:dist(seen.rx[4],qpos(at)),priorGap:dist(last.rx[4],qpos(earlier*DT))});');
const run=new Function(observedWorker.replace(end,' buildSim();\n return {sim,limit,contactTime,contactRusher,qbRows:sim.slice(0,75).map((_,i)=>qpos(i*DT)),runKeys};\n}')+'\nreturn calculateSimulation;')();
const base={s:['TEST','1st',10,25,3.4,'Cover 3',[[[-23,0],[-23,20]],[[-10,-1.5],[-10,8],[1,8]],[[8,-1.5],[8,10]],[[23,0],[23,12]],[[4,-5],[4,0],[10,2]]],[[-18,5],[-8,5],[0,5],[8,5],[-18,15],[0,15],[18,15]]],scenarioInfo:{variant:0,rush:4},seedPlay:123,hot:{},eyes:[],extended:false,ex:0,side:1,mir:1,preState:null,motionLog:[],difficulty:1.13,selectedQB:'Generic',PROFILES:{Generic:[2.8,15,8,0,90,1,7.2]},RECEIVERS:Array.from({length:5},()=>['WR',3,65,8,0,9.2]),protection:{slide:0,extra:0},passStyle:'standard',calledRun:null,aud:0,protectionChanged:false,blockRatings:[0,0,0,0,0],opponentPressure:1,campaign:false};
let cases=0;
for(const side of [-1,1])for(const depth of [3,4]){
 const x=structuredClone(base);x.s[6][4]=[[side*depth,-5],[side*depth,0],[side*10,2]];const a=run(x),b=run({...x,passStyle:'fake'});assert.deepEqual(a.sim[0],b.sim[0]);assert.deepEqual(a.sim[1].cv,b.sim[1].cv,'no first-tick play-call reaction');
 let mesh=null;for(let i=21;i<=39;i++)if(Math.hypot(b.qbRows[i].x-b.sim[i].rx[4].x,b.qbRows[i].z-b.sim[i].rx[4].z)<=1.25){mesh=i/60;break;}
 assert(mesh!==null,'fake must have reachable backfield exchange');
 assert(b.runKeys.length>0,'an assigned box reader must respond to an actual observed run step');
 for(const k of b.runKeys){assert(k.observedTick<k.j&&k.earlier<k.observedTick);assert(k.guardZ>k.initialZ&&k.guardZ>k.previousZ&&k.seenGap<k.priorGap);}
 const noLB=run({...x,passStyle:'fake',scenarioInfo:{...x.scenarioInfo,defensiveTraits:{cv:x.s[7].map(()=>({position:'CB',rating:75}))}}});assert.equal(noLB.runKeys.length,0,'no invented linebacker assignment');assert.equal(Math.sign(b.qbRows[30].x),side,'QB fake faces actual offset back');
 assert(b.qbRows[30].z===-5,'QB plants through fake, not chasing a retreat');assert(b.qbRows[60].z<-5,'QB pulls into pass drop');cases++;
 const pure=W.calculateSimulation({...x,passStyle:'fake'});assert.deepEqual(pure.sim,b.sim);assert.equal(pure.limit,b.limit);
}
const make=(fakeReach=0,reduced=false,handoff=null,at=.55,carry=false)=>{
 const players=Array.from({length:21},(_,i)=>({p:{x:i,z:7},pose:{armGuard:0,carry:carry&&i===20},d:i<11,l:i<4||i>=11&&i<=15,i:i===20?4:undefined}));
 return B.frame({x:0,z:-5},{fakeMeshReach:fakeReach,armGuard:0},players,{offense:{jersey:'#112233',helmet:'#111111'},defense:{jersey:'#ffffff',helmet:'#000000'}},at,handoff,true,reduced,null);
};
const fake=make(.8);assert.equal(fake.action.owner,0);assert.equal(fake.action.exchangeWith,21);assert.equal(fake.action.exchange,.8);assert.equal(fake.action.showBall,false);
const no=make();assert.equal(no.action.exchangeWith,-1);assert.equal(no.action.owner,-1);
const reduced=make(.8,true);assert.equal(reduced.action.exchangeWith,-1);
const handoff=make(.8,false,.5,.55,true);assert.equal(handoff.action.owner,21,'actual handoff must not be replaced by a fake');
const release=make(0,false,null,.9);assert.equal(release.action.owner,-1,'no visual QB carry after fake window');
console.log({actualWorkerMeshCases:cases,firstTickEqual:true,signedPhysicalApproach:true,actualGuardKeys:true,roleSpecific:true,visualRetainsQB:true,realHandoffUnchanged:true});
