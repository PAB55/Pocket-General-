'use strict';
const worker=require('../engine/simulation-worker.js'),oldWorker=null;
function verify(){

let checks=0;const check=(v,m)=>{if(!v)throw Error(m);checks++};
const match=worker.coordinatedZoneAssignments,bases=[{x:-5,z:8},{x:5,z:8},{x:0,z:25}],flags=[false,false,true],rx=[{x:-1,z:10},{x:4,z:12},{x:0,z:-100}];
const a=match(rx,bases,flags,[],[true,true,true]);check(a[0]!==a[1]&&a[0]>=0&&a[1]>=0,'unique underneath responsibilities');check(a[2]>=0,'deep layer independent');check(!a.includes(2),'blocked receiver excluded');
check(match(rx,bases,flags,[],[false,true,true])[0]===-1,'man or specialty excluded');
check(JSON.stringify(match(rx,bases,flags,[],[true,true,true]))===JSON.stringify(a),'deterministic');
const left=match([{x:-10,z:10}],bases,flags,[],[true,true,true]),right=match([{x:10,z:10}],bases,flags,left,[true,true,true]);check(left[0]===0&&right[1]===0&&right[0]===-1,'cross-zone handoff');
const base={available:120,team:'KC',qb:{id:'qb',processing:75},qbProfile:[2.8,15,8,0,90,1,7.2],receivers:Array.from({length:5},()=>['CPU',3,65,8,0,9.2,{},75,75]),blockRatings:[0,0,0,0,0],blockRecognition:[75,75,75,75,75],hybridRunReads:true,hybridTrenches:true,hybridReceiverReads:true,spot:25,quarter:1,seconds:900,lead:0,runRate:.20,neutralPace:33,defensiveTraits:{}};
const tally=()=>({snaps:0,completions:0,picks:0,sacks:0,gain:0,points:0});const arms={baseline:tally(),coordinated:tally()};let changed=0;
for(let seed=150001;seed<150013;seed++){const input={...base,seed},before=JSON.stringify(input),x=worker.simulateOpponentDrive(input),y=worker.simulateOpponentDrive({...input,defensiveCoordination:'zone-handoff-v1'});if(oldWorker)check(JSON.stringify(x)===JSON.stringify(oldWorker.simulateOpponentDrive(input)),'default parity');check(JSON.stringify(input)===before,'immutable input');for(const [arm,p] of [['baseline',x],['coordinated',y]]){const t=arms[arm];t.points+=p.points;for(const l of p.playLog){t.snaps++;t.gain+=l.gain;t.completions+=Number(l.result==='COMPLETE');t.picks+=Number(l.result==='INTERCEPTION');t.sacks+=Number(l.result==='SACK');}}changed+=Number(JSON.stringify(x.playLog)!==JSON.stringify(y.playLog));}
return {checks,pairedDrives:12,changedFootballReceipts:changed,arms,scope:'Synthetic joint zone matching; default offense; no calibrated efficacy claim',deploy:false};

}
module.exports={verify};if(require.main===module)console.log(JSON.stringify(verify(),null,2));
