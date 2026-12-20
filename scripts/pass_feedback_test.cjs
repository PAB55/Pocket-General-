'use strict';
const fs=require('node:fs'),path=require('node:path');
const worker=require('../engine/simulation-worker.js'),{fixture}=require('./open_pocket_audit.cjs');
function verify(source,worker,fixture){
 const start=source.indexOf('function actualPassExplanation(e){'),end=source.indexOf('function coachHTML(e){',start);
 if(start<0||end<0)throw Error('Pass feedback helpers not found');
 const height=source.slice(source.indexOf('function recordedCatchHeight(e){'),source.indexOf('// Daily Five reveals only completed-play facts;'));
 const {passFeedbackRows,passFeedbackHTML}=new Function(height+source.slice(start,end)+'return {passFeedbackRows,passFeedbackHTML};')();
 let assertions=0,attempts=0,unreachable=0,completed=0,missedAttempts=0,noAttempts=0;
 const check=(v,m)=>{if(!v)throw Error(m);assertions++;},rows=e=>Object.fromEntries(passFeedbackRows(e));
 check(source.includes('captureCatchAttempt:true},dailyStyle='),'live request must capture actual attempt');
 check(source.includes("startPhysicsAction('pass',event,()=>resolvePassFlight({...chosen})"),'fallback must use the same flag');
 check(source.includes('e.releaseSeparation=Math.min(...atRelease.cv.concat(atRelease.ru)'),'release geometry must include all defenders');
 check(source.includes('+passFeedbackHTML(e)'),'coach panel must use new rows');
 check(passFeedbackHTML({i:-1})==='','non-passing snap must not display a pass report');
 check(rows({result:'COMPLETE',actualSeparation:3})['ACTUAL CATCH-ATTEMPT SEPARATION']==='3.0yd','legacy completion');
 check(rows({result:'INCOMPLETE',sep:4})['ACTUAL CATCH-ATTEMPT SEPARATION']==='—','never substitute forecast for actual');
 check(rows({refined:true,forecastCatchYards:null,sep:5})['PROJECTED CATCH SEPARATION']==='—','unreachable forecast');
 check(rows({offTarget:true})['BALL PLACEMENT']==='OFF TARGET','off target label');
 check(rows({})['THROW ACCURACY EST.']==='—','missing accuracy is not 100%');
 const drop={i:4,result:'INCOMPLETE',deadReason:'DROPPED PASS',release:1.19,end:2.5,catchAttempt:{elapsed:.95,height:2.548,reach:.827,separation:5.474}};
 check(passFeedbackHTML(drop).includes('high ball (2.55 yd above the turf)'),'high-ball evidence');
 check(passFeedbackHTML({...drop,catchAttempt:{...drop.catchAttempt,height:1.12}}).includes('low ball (1.12 yd above the turf)'),'low-ball evidence');
 check(!passFeedbackHTML({...drop,catchAttempt:{...drop.catchAttempt,height:2.30}}).includes('above the turf'),'normal ball does not gain high/low label');
 check(passFeedbackHTML({...drop,passContact:{kind:'tip'}}).includes('deflected'),'tips retain precedence');
 check(!passFeedbackHTML({...drop,catchAttempt:undefined}).includes('above the turf'),'no invented attempt');
 for(let i=0;i<8;i++)for(const release of [1.25,1.75]){
  const input=fixture(i,809521),job={kind:'throw-probe',release},plain=worker.calculateSimulation(input,job),detail=worker.calculateSimulation(input,{...job,diagnostics:true});
  check(JSON.stringify({...detail,candidates:detail.candidates.map(({diagnostics,...c})=>c)})===JSON.stringify(plain),'diagnostics must not change pass outcomes');
  for(const c of detail.candidates){
   const d=c.diagnostics,e={i:c.receiver,result:c.result,release,releaseSeparation:d.releaseSeparation,refined:true,forecastCatchYards:d.forecastReachable?0:null,sep:d.forecastCatchSeparation,pressure:d.pressure,prob:c.catchChance,risk:c.pickRisk,executionChance:d.executionChance,offTarget:c.offTarget,catchAttempt:d.actualAttempt},r=rows(e);
   check(r['RELEASE SEPARATION']===d.releaseSeparation.toFixed(1)+'yd','release value');
   check(r['PROJECTED CATCH SEPARATION']===(d.forecastReachable?d.forecastCatchSeparation.toFixed(1)+'yd':'—'),'forecast value');
   check(r['ACTUAL CATCH-ATTEMPT SEPARATION']===(d.actualAttempt?d.actualAttempt.separation.toFixed(1)+'yd':'—'),'actual value');
   check(r['BALL-TO-RECEIVER REACH']===(d.actualAttempt?d.actualAttempt.reach.toFixed(1)+'yd':'—'),'actual reach');
   check(!passFeedbackHTML(e).includes('NaN'),'invalid display');
   attempts++;unreachable+=Number(!d.forecastReachable);completed+=Number(c.result==='COMPLETE');missedAttempts+=Number(c.result==='INCOMPLETE'&&!!d.actualAttempt);noAttempts+=Number(!d.actualAttempt);
  }
 }
 check(attempts>0&&completed>0&&missedAttempts>0&&noAttempts>0,'fixture must exercise completion, missed catch attempt and absent catch attempt');
 return {assertions,attempts,unreachable,completed,missedAttempts,noAttempts};
}
module.exports={verify};
if(require.main===module)console.log(verify(fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8'),worker,fixture));
