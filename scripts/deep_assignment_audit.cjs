'use strict';
// Adds observations to an isolated worker only; no gameplay decision reads them.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),Module=require('node:module');
const root=path.resolve(__dirname,'..'),p=path.join(root,'engine/simulation-worker.js'),worker=require(p);
let code=fs.readFileSync(p,'utf8');
const one=(a,b)=>{assert.equal(code.split(a).length,2,a);code=code.replace(a,b);};
one('let sim=[],limit=MAX_LIVE,contactTime=null,contactRusher=null;','const assignmentTrace=[];let sim=[],limit=MAX_LIVE,contactTime=null,contactRusher=null;');
one('zoneMemory=zone;nextZoneReview=time+(difficulty>1.05?.18:.24);}', 'zoneMemory=zone;nextZoneReview=time+(difficulty>1.05?.18:.24);}assignmentTrace[j]=zone.slice();');
one(' const players=capturePlayers(e.release),frames=[],speed=',`
 if(!forecast&&(e.intendedTarget||e.target).z>=30){
  const at=Math.max(0,Math.floor(e.release/DT)),graph=assignmentTrace[at],i=e.i,f=frameAt(e.release);
  const deep=f.cv.map((d,j)=>({d,j,k:graph?.[j]??-1})).filter(({j})=>deepRole(s[5],j,f.cv.length)&&!(man()&&j<5)&&!modeledRole(s[5],j,f.cv.length));
  const lead=e.intendedTarget||e.target,closest=deep.slice().sort((x,y)=>dist(x.d,lead)-dist(y.d,lead))[0];
  const r=f.rx[i];
  e.assignmentTrace={hasDeep:deep.length>0,targetAssigned:deep.some(a=>a.k===i),
   nearestResponsibility:closest?.k===undefined?'no role':closest.k<0?'landmark':closest.k===i?'target':'other receiver',
   nearestLateral:closest?Math.abs(closest.d.x-lead.x):null,nearestAhead:closest?closest.d.z-r.z:null};
 }
 const players=capturePlayers(e.release),frames=[],speed=`);
one('intendedAir:e.intendedAir??null,completedAir:', 'intendedAir:e.intendedAir??null,assignmentTrace:e.assignmentTrace??null,completedAir:');
const shadow=new Module(p,module);shadow.filename=p;shadow.paths=Module._nodeModulePaths(path.dirname(p));shadow._compile(code,p);
const {createLab}=require('./physics_self_play.cjs'),{createDiverseLab}=require('./diverse_physics_lab.cjs');
const lab=createDiverseLab(fs.readFileSync(path.join(root,'index.html'),'utf8'),worker,createLab);
const seeds=['roof-holdout-dec17-ae0','roof-holdout-dec17-f91'],schemes=['Cover 2','Cover 3','Cover 4','Cover 1','Cover 0 blitz','Cover 2 Man'],policies=['quick','balanced','vertical','patient'],n=Number(process.argv[2]||144);
const rows={design:'Descriptive labels at the last pre-release 60 Hz sample; declared deep zones only, not actual NFL assignments. Closest is relative to the intended target location, not who made contact.',splits:{}};
for(const seed of seeds){
 const out=rows.splits[seed]={};
 for(let i=0;i<n;i++){
  const input=lab.input(lab.scenario(seed+':'+i,true),schemes[i%6]);
  for(const policy of policies){
   const job={kind:'agent-snap',policy,diagnostics:true},baseline=worker.calculateSimulation(input,job);
   if(!(baseline.intendedAir>=30))continue;
   const {assignmentTrace:a,...actual}=shadow.exports.calculateSimulation(input,job);
   assert.deepEqual(actual,baseline);
   const r=(out[a.nearestResponsibility]??={throws:0,completions:0,picks:0,anyDeepAssignedToTarget:0,nearestAheadAtLeastOneYard:0,nearestLateralAtLeastEightYards:0});
   r.throws++;r.completions+=Number(actual.result==='COMPLETE');r.picks+=Number(actual.result==='INTERCEPTION');
   r.anyDeepAssignedToTarget+=Number(a.targetAssigned);r.nearestAheadAtLeastOneYard+=Number(a.nearestAhead>=1);
   r.nearestLateralAtLeastEightYards+=Number(a.nearestLateral>=8);
  }
 }
}
console.log(JSON.stringify(rows,null,2));
