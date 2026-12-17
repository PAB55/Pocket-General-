'use strict';
// Read-only model diagnostic. "Impossible" is under the declared generous
// reach envelope, not a claim about tracked NFL players or role assignments.
const fs=require('node:fs'),path=require('node:path'),Module=require('node:module'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),wp=path.join(root,'engine/simulation-worker.js'),src=fs.readFileSync(wp,'utf8');
const one=(a,b)=>{assert.equal(code.split(a).length,2,a);code=code.replace(a,b);};
let code=src;
one(' const players=capturePlayers(e.release),frames=[],speed=',`
 if(!forecast&&(e.intendedTarget||e.target).z>=30){
  const release=frameAt(e.release),deep=release.cv.filter((_,i)=>deepRole(s[5],i,release.cv.length)&&!(man()&&i<5));
  // Give every deep zone defender 12 yd/s immediately, no read delay,
  // and allow either the top of its existing playable window or the ground.
  // This is intentionally more generous than the installed movement system.
  let canReach=false,minGap=null;
  for(let at=.15;at<e.ground;at+=DT){
   const h=e.height(at),b=ballAt(e,at);if(h<.35||h>3.05||Math.abs(b.x)>26.67)continue;
   for(const d of deep){const gap=dist(d,b)-12*at-1.05;minGap=minGap===null?gap:Math.min(minGap,gap);if(gap<=0)canReach=true;}
  }
  e.helpEnvelope={deep:deep.length,canReach,minGap};
 }
 const players=capturePlayers(e.release),frames=[],speed=`);
one('intendedAir:e.intendedAir??null,completedAir:','intendedAir:e.intendedAir??null,helpEnvelope:e.helpEnvelope??null,completedAir:');
const engine=new Module(wp,module);engine.filename=wp;engine.paths=Module._nodeModulePaths(path.dirname(wp));engine._compile(code,wp);
const lab=require('./diverse_physics_lab.cjs').createDiverseLab(fs.readFileSync(path.join(root,'index.html'),'utf8'),engine.exports,require('./physics_self_play.cjs').createLab);
const result={design:'CPU-selected 30+ yard attempts; bound tests the actual sampled ball trajectory using only defenders in declared deep zone roles. Optimistic constant 12 yd/s, no delay, 1.05 yd reach; not live physics or actual chart data.',cohorts:{}};
const schemes=['Cover 1','Cover 2','Cover 3','Cover 4','Cover 0 blitz','Cover 2 Man'],policies=['quick','balanced','vertical','patient'];
for(const seed of ['reachable-help-9aa3','reachable-help-34b1']){
 const out=result.cohorts[seed]={attempts:0,completed:0,noDeepRole:0,noDeepRoleComp:0,reachable:0,reachableComp:0,outOfRange:0,outOfRangeComp:0};
 for(let i=0;i<192;i++){
  const input=lab.input(lab.scenario(seed+':'+i,true),schemes[i%6]);
  const live=require(wp);
  for(const policy of policies){
   const job={kind:'agent-snap',policy,diagnostics:true},e=engine.exports.calculateSimulation(input,job);
   const {helpEnvelope:flag,...remaining}=e;
   assert.deepEqual(remaining,live.calculateSimulation(input,job),'Observational audit changed game results.');
   if(e.intendedAir<30||!Number.isFinite(e.intendedAir))continue;
   assert(flag);
   const comp=e.result==='COMPLETE',bin=!flag.deep?'noDeepRole':flag.canReach?'reachable':'outOfRange';
   out.attempts++;out.completed+=comp;out[bin]++;out[bin+'Comp']+=comp;
  }
 }
}
console.log(JSON.stringify(result,null,2));
