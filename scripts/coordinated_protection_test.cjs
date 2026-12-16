'use strict';
const worker=require('../engine/simulation-worker.js'),oldWorker=null;
function verify(){

let checks=0;const check=(v,m)=>{if(!v)throw Error(m);checks++};
const makeFront=n=>Array.from({length:n},(_,i)=>({x:(i-(n-1)/2)*3.5,z:2}));
const neutral=worker.coordinatedProtection(makeFront(4),true),heavy=worker.coordinatedProtection(makeFront(6),true);
check(neutral.extra===0&&!neutral.overload&&neutral.slide===0,'four-man front');
check(heavy.extra===1&&heavy.overload&&heavy.slide===0,'six-man overload');
check(worker.coordinatedProtection(makeFront(6),false).extra===0,'missing RB');
check(worker.coordinatedProtection([{x:-4,z:2},{x:-6,z:2},{x:-8,z:2},{x:3,z:2}],true).slide===-1,'left overload');
check(worker.coordinatedProtection([{x:NaN,z:2}],true).extra===0,'invalid input');
check(worker.coordinatedProtection(makeFront(6).map(p=>({...p,z:8})),true).extra===0,'deep defenders not rush threat');
const slots={receivers:[{id:'w0',pos:'WR'},{id:'w1',pos:'WR'},{id:'t2',pos:'TE'},{id:'w3',pos:'WR'},{id:'r4',pos:'RB'}],line:['LT','LG','C','RG','RT'].map(pos=>({id:pos,pos}))};
const base={available:120,team:'KC',qb:{id:'qb',processing:75},qbProfile:[2.8,15,8,0,90,1,7.2],receivers:Array.from({length:5},()=>['CPU',3,65,8,0,9.2,{},75,75]),blockRatings:[0,0,0,0,0],blockRecognition:[75,75,75,75,75],hybridRunReads:true,hybridTrenches:true,hybridReceiverReads:true,spot:25,quarter:1,seconds:900,lead:0,runRate:.20,neutralPace:33,defensiveTraits:{},offensiveLearning:slots,qbDiagnostics:true};
const tally=()=>({snaps:0,passes:0,sacks:0,picks:0,completions:0,points:0,gain:0,overloads:0,rbTargetsOnOverload:0});
const a=tally(),b=tally();let changed=0;
function add(t,p){t.points+=p.points;for(const l of p.playLog){t.snaps++;t.passes+=Number(l.call==='quick'||l.call==='balanced'||l.call==='vertical');t.sacks+=Number(l.result==='SACK');t.picks+=Number(l.result==='INTERCEPTION');t.completions+=Number(l.result==='COMPLETE');t.gain+=l.gain;if(l.coordination?.extra){t.overloads++;t.rbTargetsOnOverload+=Number(l.qb?.target===4);}}}
for(let seed=140001;seed<140013;seed++){const input={...base,seed},before=JSON.stringify(input),x=worker.simulateOpponentDrive(input),y=worker.simulateOpponentDrive({...input,coordination:'protection-v1'});if(oldWorker)check(JSON.stringify(x)===JSON.stringify(oldWorker.simulateOpponentDrive(input)),'default receipt parity');check(JSON.stringify(input)===before,'input immutable');check(y.offensiveEvidence.every(v=>slots.line.some(p=>p.id===v.playerId)||v.playerId==='r4'),'attributed evidence');check(y.playLog.every(l=>!l.coordination||l.coordination.extra===0||l.qb?.target!==4),'blocked RB cannot receive');add(a,x);add(b,y);changed+=Number(JSON.stringify(x.playLog)!==JSON.stringify(y.playLog.map(({coordination,...l})=>l)));}
check(b.overloads>0,'physical shared signal exercised');check(b.rbTargetsOnOverload===0,'no illegal blocker target');
return {checks,pairedDrives:12,changedFootballReceipts:changed,baseline:a,coordinated:b,scope:'Synthetic paired physical drives; default QB read model; experimental protection only; not NFL calibration or independent efficacy proof',deploy:false};

}
module.exports={verify};if(require.main===module)console.log(JSON.stringify(verify(),null,2));
