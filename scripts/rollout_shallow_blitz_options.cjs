'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const worker=require('../engine/simulation-worker.js');
const root=path.join(__dirname,'..'),w=fs.readFileSync(path.join(root,'engine/simulation-worker.js'),'utf8'),page=fs.readFileSync(path.join(root,'index.html'),'utf8');
const qbSource=w.slice(w.indexOf('function baseQB('),w.indexOf('function scrambleRoles('));
const awaySource=page.match(/^function canThrowAway\(x\)\{[^\n]+/m)[0];
const canAway=new Function(awaySource+';return canThrowAway;')();
const qb=new Function('input',`const {scenarioInfo,extended,ex,side,PROFILES,selectedQB,passStyle,calledRun}=input;const cl=(x,a,b)=>Math.max(a,Math.min(b,x)),P=(x,z)=>({x,z});`+qbSource+'return qpos;');
const exact=3463547161,timing=[.35,.55,.70,.85,1.05];
const filter=(c,depth)=>c.diagnostics.targetDepth>=depth[0]&&c.diagnostics.targetDepth<=depth[1]&&c.diagnostics.forecastReachable&&c.diagnostics.forecastCatchSeparation>=2.5&&c.catchChance>=.60&&c.pickRisk<=.06;
const expose=c=>c&&{receiver:c.receiver,type:c.type,depth:c.diagnostics.targetDepth,arrivalGap:c.diagnostics.forecastCatchSeparation,reach:c.diagnostics.forecastAttempt?.reach??null,catchChance:c.catchChance,pickRisk:c.pickRisk,actual:c.result,reason:c.diagnostics.deadReason};
const best=xs=>xs.sort((a,b)=>b.catchChance-a.catchChance||a.pickRisk-b.pickRisk)[0];
function audit(input){
 const q=qb(input),sim=worker.calculateSimulation(input);
 let firstAway=null;
 for(let frame=Math.ceil(input.ex*60);frame/60<sim.limit;frame++){
  const t=frame/60;
  if(canAway(q(t).x)){firstAway=t;break;}
 }
 const windows=timing.map(dt=>{
  const at=input.ex+dt,p=worker.calculateSimulation(input,{kind:'throw-probe',release:at,diagnostics:true});
  const short=p.candidates.filter(c=>c.type!=='lob'&&filter(c,[0,10]));
  const middle=p.candidates.filter(c=>c.diagnostics.targetDepth>10&&filter(c,[10,22]));
  const closestMiddle=best(p.candidates.filter(c=>c.diagnostics.targetDepth>10&&c.diagnostics.targetDepth<=22&&c.diagnostics.forecastReachable));
  return {dt,at,alive:p.available,position:q(at),throwaway:p.available&&canAway(q(at).x),short:expose(best(short))??null,medium:expose(best(middle))??null,bestReachableMedium:expose(closestMiddle)??null,assignedSlot:expose(best(p.candidates.filter(c=>c.receiver===1&&c.type!=='lob')))??null};
 });
 return {side:input.side,limit:sim.limit,contactTime:sim.contactTime,firstAway,awayRemaining:firstAway===null?null:sim.limit-firstAway,windows};
}
const data=JSON.parse(fs.readFileSync(process.argv[2],'utf8')),saved=data.find(r=>r.seedPlay===exact);
assert(saved&&saved.day===14&&saved.snap===1&&saved.s[0]==='SHALLOW'&&saved.s[5]==='Cover 0 blitz','expected browser case no longer present');
// The trace uses .72s and the mirrored left-index side for the first browser case.
const normal={...saved,ex:.72,side:0,extended:false},traceSide=-(saved.mir||1);
const scenarios=[audit({...normal,extended:true,side:traceSide,scenarioInfo:{...normal.scenarioInfo,playerRollout:true}}),audit({...normal,extended:true,side:-traceSide,scenarioInfo:{...normal.scenarioInfo,playerRollout:true}}),audit(normal)];
assert(scenarios[0].windows.every(r=>!r.short),'baseline no-short rollout premise failed');
console.log(JSON.stringify({seed:exact,scope:'Matched browser-origin fixture; ranks by forecast criteria, not realized outcomes.',distance:saved.s[2],down:saved.s[1],scenario:scenarios},null,2));
