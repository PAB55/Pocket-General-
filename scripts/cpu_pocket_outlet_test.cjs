'use strict';
function audit(worker,prior=null){
 let checks=0;const check=(ok,m)=>{if(!ok)throw Error(m);checks++};
 const q={x:0,z:-7},rx=[{x:5,z:3}],clear={rx,cv:[{x:-10,z:8}],ru:[{x:-3,z:-5}]},blocked={...clear,ru:[{x:2.5,z:-2}]};
 check(worker.viablePocketOutlet(q,clear,[true],3,2,75),'clear outlet');
 check(!worker.viablePocketOutlet(q,blocked,[true],3,2,75),'lane obstructed despite separation');
 check(!worker.viablePocketOutlet(q,clear,[true],1.5,8,75),'insufficient release time');
 check(!worker.viablePocketOutlet(q,clear,[false],3,2,75),'blocker ineligible');
 const base={available:120,team:'KC',qb:{id:'qb',processing:75,recognition:75},qbProfile:[2.8,15,8,0,90,1,7.9],receivers:Array.from({length:5},()=>['CPU',3,65,8,0,9.2,{},75,75]),blockRatings:[-.65,-.65,-.65,-.65,-.65],blockRecognition:[65,65,65,65,65],hybridRunReads:true,hybridTrenches:true,hybridReceiverReads:true,spot:25,quarter:1,seconds:900,lead:0,runRate:.2,neutralPace:33,defensiveTraits:{},qbModel:'observed-pressure-v1',qbDiagnostics:true,timingExperiment:true};
 const tally=()=>({drives:0,snaps:0,passes:0,sacks:0,interceptions:0,completions:0,points:0,yards:0,escapes:0,escapeSacks:0,climbs:0,rollouts:0});
 const arms={none:tally(),v1:tally(),v2:tally()};let changed=0,escapeReceipts=[];
 const strip=p=>JSON.stringify(p.playLog.map(({pocket,...l})=>l));
 for(let seed=210001;seed<210033;seed++){const input={...base,seed},results={none:worker.simulateOpponentDrive(input),v1:worker.simulateOpponentDrive({...input,pocketModel:'observed-escape-v1'}),v2:worker.simulateOpponentDrive({...input,pocketModel:'observed-escape-v2'})};
 if(prior){check(JSON.stringify(results.none)===JSON.stringify(prior.simulateOpponentDrive(input)),'default parity');check(JSON.stringify(results.v1)===JSON.stringify(prior.simulateOpponentDrive({...input,pocketModel:'observed-escape-v1'})),'v1 parity');}
 for(const [name,r] of Object.entries(results)){const t=arms[name];t.drives++;t.points+=r.points;for(const l of r.playLog){t.snaps++;t.passes+=Number(!!l.qb);t.yards+=l.gain;t.sacks+=Number(l.result==='SACK');t.interceptions+=Number(l.result==='INTERCEPTION');t.completions+=Number(l.result==='COMPLETE');if(l.pocket?.escapeAt!=null){check(l.pocket.escapeAt>=1.2&&l.pocket.escapeAt<=3.2&&[-1,0,1].includes(l.pocket.escapeSide)&&l.end+1e-8>=l.pocket.escapeAt,'causal escape outcome');t.escapes++;t.escapeSacks+=Number(l.result==='SACK');t.climbs+=Number(l.pocket.escapeSide===0);t.rollouts+=Number(Math.abs(l.pocket.escapeSide)===1);if(name==='v2')escapeReceipts.push({seed,spot:l.spot,call:l.call,scheme:l.scheme,at:l.pocket.escapeAt,side:l.pocket.escapeSide,result:l.result,gain:l.gain});}}}
 changed+=Number(strip(results.v1)!==strip(results.v2));}
 return {checks,pairedDrives:32,arms,changedVsV1:changed,escapeReceipts,scope:'Disjoint synthetic stress seeds; v2 uses delayed lane clearance and estimated release time, not future contact; no deployment.',deploy:false};
}
module.exports={audit};if(require.main===module)console.log(JSON.stringify(audit(require('../engine/simulation-worker.js')),null,2));
