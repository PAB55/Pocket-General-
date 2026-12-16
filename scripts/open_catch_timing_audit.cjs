'use strict';
const fs=require('node:fs'),path=require('node:path'),Module=require('node:module'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
const root=path.join(__dirname,'..');
const parent='7c81e776b74bd2c067c795c90460ff3455ecae9f0edff4097c3b7bcb03d3a36f';
function engine(candidate){
 const p=path.join(root,'engine','simulation-worker.js');
 const src=candidate?fs.readFileSync(p,'utf8'):execFileSync('git',['show',parent+':engine/simulation-worker.js'],{cwd:root,encoding:'utf8'});
 const old='result:actual.result,offTarget:!!actual.offTarget,contact:actual.passContact??null,opportunities:actual.contactOpportunities?.length??0';
 assert.equal(src.split(old).length,2);
 const patch='result:actual.result,deadReason:actual.deadReason,pressure,depth:actual.intendedTarget?.z??actual.target?.z,releaseSep:Math.min(...frameAt(at).cv.map(d=>dist(d,frameAt(at).rx[i]))),auditCatch:actual.auditCatch??null,offTarget:!!actual.offTarget,contact:actual.passContact??null,opportunities:actual.contactOpportunities?.length??0';
 const m=new Module(p,module);m.filename=p;m.paths=Module._nodeModulePaths(path.dirname(p));m._compile(src.replace('if(forecast)forecastCatch=survival*chance*execution;','if(forecast)forecastCatch=survival*chance*execution;else e.auditCatch={nearest,reach,chance};').replace(old,patch),p);return m.exports;
}
const old=engine(false),now=engine(true);
const base={s:['AUDIT','2nd',8,40,3.4,'Cover 3',[[[-23,0],[-23,6],[-14,10]],[[-10,-1.5],[-10,8],[1,8]],[[8,-1.5],[8,10],[17,16]],[[23,0],[23,15],[15,26]],[[4,-5],[4,0],[13,3]]],[[-18,5],[-8,5],[0,5],[8,5],[-18,15],[0,15],[18,15]]],scenarioInfo:{variant:0,rush:4},seedPlay:0,hot:{},eyes:[],extended:false,ex:0,side:0,mir:1,preState:null,motionLog:[],difficulty:1.13,selectedQB:'QB',PROFILES:{QB:[2.8,15,8,0,90,1,7.2]},RECEIVERS:Array.from({length:5},()=>['WR',3,65,8,0,9.2]),protection:{slide:0,extra:0},passStyle:'standard',calledRun:null,aud:0,protectionChanged:false,blockRatings:[0,0,0,0,0],opponentPressure:1,campaign:false};


const empty=()=>({cases:0,complete:0,incomplete:0,interception:0});
const groups={openPocket:{before:empty(),after:empty()},coveredAtRelease:{before:empty(),after:empty()},pressured:{before:empty(),after:empty()},rollout:{before:empty(),after:empty()}};
const record=(t,a)=>{t.cases++;t[a.result.toLowerCase()]++;};
let noReachableRelease=0,changed=0,offTargetOutcomeChanges=0;
for(let i=0;i<192;i++){
 const input=structuredClone(base);const [scheme,rush]=[['Cover 1',4],['Cover 3',4],['Cover 2',4],['Cover 4',4],['Cover 0 blitz',6],['Cover 2 Man',4]][i%6];input.s[5]=scheme;input.scenarioInfo={rush,variant:Math.floor(i/6)%6};
 if(rush===6)input.s[7]=input.s[7].slice(0,5);input.seedPlay=944701+i;input.difficulty=i%3===0?1:1.13;input.blockRatings.fill(i%2===0?-.22:.17);
 input.PROFILES.QB[3]=[0,6,-2,3][i%4];input.RECEIVERS=input.RECEIVERS.map((r,j)=>{r[2]=[65,73,80,87,92][(j+Math.floor(i/24))%5];return r;});
 const release=[.80,1.15,1.55,1.95,2.35,2.70][Math.floor(i/6)%6],rolling=i%4===1;
 if(rolling){input.extended=true;input.ex=release-.6;input.side=i%2?1:-1;input.scenarioInfo.playerRollout=true;}
 const job={kind:'throw-probe',release},a=old.calculateSimulation(input,job),b=now.calculateSimulation(input,job);
 assert.equal(a.available,b.available);assert.equal(a.limit,b.limit);
 if(!a.available){noReachableRelease++;continue;}
 for(let j=0;j<a.candidates.length;j++){
  const x=a.candidates[j],y=b.candidates[j];
  assert.equal(x.type,y.type);assert.equal(x.receiver,y.receiver);assert.equal(x.offTarget,y.offTarget);
  const key=rolling?'rollout':x.pressure<3?'pressured':x.releaseSep>=3.6?'openPocket':'coveredAtRelease';
  record(groups[key].before,x);record(groups[key].after,y);
  if(key==='rollout'||key==='pressured')assert.deepEqual(x,y,'Inactive catch decision changed');
  if(x.offTarget){offTargetOutcomeChanges+=Number(x.result!==y.result);assert.equal(x.deadReason,y.deadReason,'Off-target outcomes must not change');}
  changed+=Number(x.result!==y.result);
 }
}
assert(groups.openPocket.after.complete>groups.openPocket.before.complete,'No benefit to open-pocket throws');
assert(groups.openPocket.after.interception===groups.openPocket.before.interception,'Unexpected change in open-pocket interceptions');
console.log(JSON.stringify({parent,scenarioCount:192,noReachableRelease,changed,offTargetOutcomeChanges,groups,scope:'New synthetic paired release scenarios. Match receiver, trajectory, snap, and release time. Open pocket means 3+ yards to rush and 3.6+ yards receiver separation at release. Defender contact can still occur during flight. Not an NFL calibration or a prediction for a player session.'},null,2));
