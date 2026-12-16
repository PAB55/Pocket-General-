'use strict';
const worker=require('../engine/simulation-worker.js'),oldWorker=null;
function verify(){

let checks=0;const check=(v,m)=>{if(!v)throw Error(m);checks++};
const front=[{x:5.25,z:2},{x:-5.25,z:2},{x:1.75,z:2},{x:-1.75,z:2}],roles=worker.coordinatedRushLanes(front);
check(roles[0].role==='contain'&&roles[0].side===1&&roles[1].side===-1,'opposite edge containment');
check(roles[2].role==='compress'&&roles[3].role==='compress'&&roles[2].lane>roles[3].lane,'separate interior lanes');
check(worker.coordinatedRushLanes([{x:NaN,z:2}])===null,'invalid front');
const q={x:0,z:-7},p={x:5,z:-2},edge=worker.coordinatedRushTarget(roles[0],p,q,[]),near=worker.coordinatedRushTarget(roles[0],{x:.3,z:-6.8},q,[]);
check(edge.x>q.x&&edge.z>q.z,'containment leverage');check(near.x===q.x&&near.z===q.z,'close pursuit');
check(worker.coordinatedRushTarget(roles[1],{x:-6,z:-2},q,[]).x<0,'left edge');
const base={available:120,team:'KC',qb:{id:'qb',processing:75,recognition:75},qbProfile:[2.8,15,8,0,90,1,7.9],receivers:Array.from({length:5},()=>['CPU',3,65,8,0,9.2,{},75,75]),blockRatings:[-.65,-.65,-.65,-.65,-.65],blockRecognition:[65,65,65,65,65],hybridRunReads:true,hybridTrenches:true,hybridReceiverReads:true,spot:25,quarter:1,seconds:900,lead:0,runRate:.20,neutralPace:33,defensiveTraits:{},timingExperiment:true,qbDiagnostics:true};
const tally=()=>({snaps:0,sacks:0,picks:0,completions:0,gain:0,points:0});const a=tally(),b=tally();let changed=0;
function add(t,p){t.points+=p.points;for(const l of p.playLog){t.snaps++;t.sacks+=Number(l.result==='SACK');t.picks+=Number(l.result==='INTERCEPTION');t.completions+=Number(l.result==='COMPLETE');t.gain+=l.gain;}}
for(let seed=180001;seed<180017;seed++){const input={...base,seed},before=JSON.stringify(input),x=worker.simulateOpponentDrive(input),y=worker.simulateOpponentDrive({...input,rushCoordination:'contain-v1'});if(oldWorker)check(JSON.stringify(x)===JSON.stringify(oldWorker.simulateOpponentDrive(input)),'prior-head default parity');check(JSON.stringify(input)===before,'immutable input');check(y.playLog.every(l=>Number.isFinite(l.gain)&&Number.isFinite(l.end)),'valid physical outcomes');add(a,x);add(b,y);changed+=Number(JSON.stringify(x.playLog)!==JSON.stringify(y.playLog));}
return {checks,pairedDrives:16,changedFootballReceipts:changed,baseline:a,coordinated:b,scope:'Synthetic weak line and varied QB timing; containment only after release from blocks; no rate overrides',deploy:false};

}
module.exports={verify};if(require.main===module)console.log(JSON.stringify(verify(),null,2));
