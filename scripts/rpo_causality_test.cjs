'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),W=require('../engine/simulation-worker');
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
 const x=structuredClone(base);x.s[0]='RPO SLANT';x.s[6][4]=[[side*depth,-5],[side*depth,0],[side*10,2]];const a=run(x),b=run({...x,passStyle:'rpo'});assert.deepEqual(a.sim[0],b.sim[0]);assert.deepEqual(a.sim[1].cv,b.sim[1].cv,'no first-tick play-call reaction');
 let mesh=null;for(let i=21;i<=51;i++)if(Math.hypot(b.qbRows[i].x-b.sim[i].rx[4].x,b.qbRows[i].z-b.sim[i].rx[4].z)<=1.25){mesh=i/60;break;}
 assert(mesh!==null,'standalone RPO must have reachable exchange');
 assert(b.runKeys.length>0,'assigned box reader responds to actual observed run step');
 for(const k of b.runKeys)assert(k.observedTick<k.j&&k.earlier<k.observedTick&&k.guardZ>k.initialZ&&k.guardZ>k.previousZ&&k.seenGap<k.priorGap);
 const noLB=run({...x,passStyle:'rpo',scenarioInfo:{...x.scenarioInfo,defensiveTraits:{cv:x.s[7].map(()=>({position:'CB',rating:75}))}}});assert.equal(noLB.runKeys.length,0,'no invented linebacker assignment');
 const pure=W.calculateSimulation({...x,passStyle:'rpo'});assert.deepEqual(pure.sim,b.sim);
 const hand=W.calculateSimulation({...x,passStyle:'rpo'},{kind:'run',timeline:W.packSimulation(pure),event:{i:-1,result:'HANDOFF',gain:0,score:0,end:mesh}});assert.equal(hand.result,'HANDOFF');assert.equal(hand.catchAt,mesh);cases++;
}
console.log({actualWorkerMeshCases:cases,firstTickEqual:true,observedGuardKeys:true,roleSpecific:true,physicalHandoff:true});
