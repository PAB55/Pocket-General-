'use strict';
function audit(worker,priorWorker=null){
 let checks=0;const check=(ok,m)=>{if(!ok)throw Error(m);checks++};
 const base={available:120,team:'KC',qb:{id:'qb',processing:75,recognition:75},qbProfile:[2.8,15,8,0,90,1,7.9],receivers:Array.from({length:5},()=>['CPU',3,65,8,0,9.2,{},75,75]),blockRatings:[-.65,-.65,-.65,-.65,-.65],blockRecognition:[65,65,65,65,65],hybridRunReads:true,hybridTrenches:true,hybridReceiverReads:true,spot:25,quarter:1,seconds:900,lead:0,runRate:.2,neutralPace:33,defensiveTraits:{},qbModel:'observed-pressure-v1',qbDiagnostics:true,pocketModel:'observed-escape-v1'};
 const cohorts={original:{},variedTiming:{}};
 for(const [name,timing] of [['original',false],['variedTiming',true]]){
  const aggregate={drives:0,passes:0,escapes:0,sacks:0,ticks:0,early:0,late:0,hold:0,blind:0,immobile:0,ineligible:0,wideGap:0,narrowGap:0,window:0,notClosing:0,openReceiver:0,trigger:0,minObservedGap:null,maxClosing:null};
  for(let seed=160001;seed<160025;seed++){
   const input={...base,seed,...(timing?{timingExperiment:true}:{})},plain=worker.simulateOpponentDrive(input),traced=worker.simulateOpponentDrive({...input,pocketDiagnostics:true});
   if(priorWorker)check(JSON.stringify(plain)===JSON.stringify(priorWorker.simulateOpponentDrive(input)),'prior experimental parity');
   const strip={...traced,playLog:traced.playLog.map(l=>{if(!l.pocket)return l;const {trace,...pocket}=l.pocket;return {...l,pocket};})};
   check(JSON.stringify(plain)===JSON.stringify(strip),'trace observational parity');aggregate.drives++;
   for(const l of traced.playLog){if(!l.pocket)continue;const t=l.pocket.trace;aggregate.passes++;aggregate.escapes+=Number(l.pocket.escapeAt!==null);aggregate.sacks+=Number(l.result==='SACK');
    check(t&&t.ticks===t.early+t.late+t.hold+t.blind+t.immobile+t.ineligible+t.wideGap+t.narrowGap+t.window,'all pre-escape ticks attributed');
    check(t.window===t.notClosing+t.openReceiver+t.trigger,'all candidate windows attributed');check(t.trigger===Number(l.pocket.escapeAt!==null),'escape trigger correspondence');
    for(const key of Object.keys(t)){if(key==='minObservedGap'||key==='maxClosing'){if(t[key]!==null)aggregate[key]=aggregate[key]===null?t[key]:key==='minObservedGap'?Math.min(aggregate[key],t[key]):Math.max(aggregate[key],t[key]);}else aggregate[key]+=t[key];}
   }
  }
  cohorts[name]=aggregate;
 }
 return {checks,cohorts,scope:'Opt-in observational diagnostics only, weak-line synthetic drives; decision policy unchanged.',deploy:false};
}
module.exports={audit};if(require.main===module)console.log(JSON.stringify(audit(require('../engine/simulation-worker.js')),null,2));
