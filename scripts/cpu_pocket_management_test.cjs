'use strict';
const worker=require('../engine/simulation-worker.js'),oldWorker=null;
function verify(){

let checks=0;const check=(ok,m)=>{if(!ok)throw Error(m);checks++};
const base={available:120,team:'KC',qb:{id:'qb',processing:75,recognition:75},qbProfile:[2.8,15,8,0,90,1,7.9],receivers:Array.from({length:5},()=>['CPU',3,65,8,0,9.2,{},75,75]),blockRatings:[-.65,-.65,-.65,-.65,-.65],blockRecognition:[65,65,65,65,65],hybridRunReads:true,hybridTrenches:true,hybridReceiverReads:true,spot:25,quarter:1,seconds:900,lead:0,runRate:.2,neutralPace:33,defensiveTraits:{},qbModel:'observed-pressure-v1',qbDiagnostics:true};
const tally=()=>({snaps:0,sacks:0,picks:0,completions:0,gain:0,points:0,escapes:0,escapeSacks:0,climbs:0,rollouts:0});
const a=tally(),b=tally();let changed=0;
function add(t,p){t.points+=p.points;for(const l of p.playLog){t.snaps++;t.sacks+=Number(l.result==='SACK');t.picks+=Number(l.result==='INTERCEPTION');t.completions+=Number(l.result==='COMPLETE');t.gain+=l.gain;if(l.pocket?.escapeAt!=null){t.escapes++;t.escapeSacks+=Number(l.result==='SACK');t.climbs+=Number(l.pocket.escapeSide===0);t.rollouts+=Number(Math.abs(l.pocket.escapeSide)===1);}}}
for(let seed=160001;seed<160025;seed++){const input={...base,seed},before=JSON.stringify(input),x=worker.simulateOpponentDrive(input),y=worker.simulateOpponentDrive({...input,pocketModel:'observed-escape-v1'});if(oldWorker)check(JSON.stringify(x)===JSON.stringify(oldWorker.simulateOpponentDrive(input)),'default parity');check(JSON.stringify(input)===before,'immutable input');check(y.playLog.every(l=>!l.pocket||l.pocket.escapeAt===null&&l.pocket.escapeSide===null||l.pocket.escapeAt>=1.2&&l.pocket.escapeAt<=3.2&&[-1,0,1].includes(l.pocket.escapeSide)&&l.end+1e-8>=l.pocket.escapeAt),'causal escape receipt');add(a,x);add(b,y);changed+=Number(JSON.stringify(x.playLog)!==JSON.stringify(y.playLog.map(({pocket,...l})=>l)));}
let invalid=false;try{worker.simulateOpponentDrive({...base,seed:160001,pocketModel:'invalid'})}catch(e){invalid=true}check(invalid,'unknown policy rejected');
return {checks,pairedDrives:24,changedFootballReceipts:changed,baseline:a,escape:b,scope:'Synthetic weak pass protection stress test; both arms use experimental observed-pressure QB; not a calibrated efficacy claim',deploy:false};

}
module.exports={verify};if(require.main===module)console.log(JSON.stringify(verify(),null,2));
