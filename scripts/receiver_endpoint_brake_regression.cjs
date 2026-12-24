'use strict';
const assert=require('assert/strict'),fs=require('fs'),path=require('path'),root=path.resolve(__dirname,'..'),source=fs.readFileSync(root+'/engine/simulation-worker.js','utf8');
const W=require(root+'/engine/simulation-worker'),L=require('./diverse_physics_lab.cjs').createDiverseLab(fs.readFileSync(root+'/index.html','utf8'),W,require('./physics_self_play.cjs').createLab);
const covers=['Cover 1','Cover 2','Cover 3','Cover 4','Cover 0 blitz','Cover 2 Man'];
function audit(src){
 let inst=src.replace('let sim=[],limit=MAX_LIVE,contactTime=null,contactRusher=null;','let sim=[],limit=MAX_LIVE,contactTime=null,contactRusher=null;const stops=[];');
 const old='p.vx*=ratio;p.vz*=ratio;';assert(inst.includes(old));inst=inst.replace(old,'stops.push({speed,remaining,acc});'+old);
 for(const old of ['else{p.vx=0;p.vz=0;}return;','else{p.vx=0;p.vz=0;}return}']){
  assert(inst.includes(old));inst=inst.replace(old,old.replace('p.vx=0;','stops.push({speed:Math.hypot(p.vx,p.vz),remaining:0,acc});p.vx=0;'));}
 inst=inst.replace('return {version:1,hz:60,spot:s[3],limit,contactTime,entities,positions};','return {version:1,hz:60,spot:s[3],limit,contactTime,entities,positions,stops};');return new Function(inst+'\nreturn calculateSimulation;')();
}
const C=audit(source);
const summary=[{stops:0,hard:0,peak:0},{stops:0,hard:0,peak:0}];let trajectories=0,options=0,dif=0,actualChanged=0,riskDiff=0,maxRisk=0,catchDiff=0,maxCatch=0,changedLimit=0,maxMove=0,positionsN=0,over1=0,examples=[],counts=[{},{}];
const seeds=+(process.env.STOP_N||8),prefix=process.env.STOP_BLOCK||'a';
for(let i=0;i<seeds;i++){const q=L.scenario('receiver-endpoint-Dec23-'+prefix+':'+i,true),base=L.input(q,covers[i%6]);base.ex=.55+.27*(i%4);
 for(const dir of [null,-1,1]){const v=structuredClone(base);if(dir!==null){v.extended=true;v.side=dir;v.scenarioInfo.playerRollout=true;v.scenarioInfo.smoothRollout=true;}
  const on=v,off={...v,scenarioInfo:{...v.scenarioInfo,settleBrake:false}},job={kind:'render-timeline'};
  const {stops:a,...old}=C(off,job),{stops:b,...trial}=C(on,job);assert.deepEqual(old,W.calculateSimulation(off,job));assert.deepEqual(trial,W.calculateSimulation(on,job));trajectories++;
  for(const [j,arr]of [a,b].entries())for(const x of arr){if(x.speed<=1e-5)continue;const m=summary[j],change=x.speed-x.remaining;m.stops++;m.hard+=change>x.acc/60+1e-7;m.peak=Math.max(m.peak,change);}
  changedLimit+=old.limit!==trial.limit;
  for(let k=0;k<Math.min(old.positions.length,trial.positions.length);k+=2){const d=Math.hypot(old.positions[k]-trial.positions[k],old.positions[k+1]-trial.positions[k+1]);positionsN++;maxMove=Math.max(maxMove,d);over1+=d>1;}
  for(const release of [.85,1.45,2.1]){
   const j={kind:'throw-probe',release},a=W.calculateSimulation(off,j),b=W.calculateSimulation(on,j);
   const pool=new Map(b.candidates.map(x=>[x.receiver+':'+x.type,x]));
   for(const x of a.candidates){const y=pool.get(x.receiver+':'+x.type);if(!y)continue;options++;counts[0][x.result]=(counts[0][x.result]||0)+1;counts[1][y.result]=(counts[1][y.result]||0)+1;
    if(JSON.stringify(x)!==JSON.stringify(y))dif++;
    if(x.result!==y.result){actualChanged++;if(examples.length<8)examples.push({i,dir,release,r:x.receiver,type:x.type,old:x.result,new:y.result,risk:[x.pickRisk,y.pickRisk]});}
    const risk=Math.abs(x.pickRisk-y.pickRisk),c=Math.abs(x.catchChance-y.catchChance);riskDiff+=risk>1e-10;catchDiff+=c>1e-10;maxRisk=Math.max(maxRisk,risk);maxCatch=Math.max(maxCatch,c);
   }
  }
 }
}
assert(summary[0].hard>0&&summary[1].hard===0);assert(changedLimit===0&&maxMove<1);console.log(JSON.stringify({scope:'paired model endpoints and throw outcomes, not NFL calibration',trajectories,options,dif,actualChanged,riskDiff,maxRisk,catchDiff,maxCatch,changedLimit,positionsN,maxMove,over1,summary,counts,examples},null,2));
