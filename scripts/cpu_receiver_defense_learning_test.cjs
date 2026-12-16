'use strict';
const fs=require('node:fs'),path=require('node:path'),source=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8'),worker=require('../engine/simulation-worker.js');
const extract=(s,n)=>{const ls=s.split("\n"),i=ls.findIndex(l=>l.startsWith("function "+n+"("));if(i<0)throw Error(n);return ls[i].endsWith("}")?ls[i]:ls.slice(i,ls.findIndex((l,j)=>j>i&&l==="}")+1).join("\n")};
const names=["intelligenceKey","playerArchetypeCatalog","developPositionIntelligence","observePositionAssignment","observePositionalPolicy","validCPUOffenseEvidence","applyCPUOffenseEvidence","recordCPUDefensiveRunEvidence"];
function verify(){const oldWorker=null;

const api=new Function("const opponent=c=>c.opp;"+names.map(n=>extract(source,n)).join("\n")+";return {"+names.join(",")+"}")();
const make=(pos,id)=>({pos,id,potential:90,attrs:{[api.intelligenceKey(pos)]:75}}),wr=make('WR','wr'),te=make('TE','te'),lb=make('LB','lb'),cb=make('CB','cb'),roster=[wr,te,lb,cb],club={roster,depth:roster.map(p=>p.id)},c={year:1,week:1,team:'BUF',opp:'KC',cpuLeague:{clubs:{KC:club}}};
let checks=0;const check=(v,m)=>{if(!v)throw Error(m);checks++};
const input={seed:7,cpuOptionRoutes:true,offensiveLearning:{receivers:[wr,null,te,null,null],line:[null,null,null,null,null]}},e={kind:'movement',playerId:'wr',context:'option-space',action:'outside',reward:.8,snapId:'7:0'},receipt={snaps:1,playLog:[{result:'COMPLETE'}],offensiveEvidence:[e]};
check(api.validCPUOffenseEvidence(receipt,input),'valid receiver experiment');
check(!api.validCPUOffenseEvidence(receipt,{...input,cpuOptionRoutes:false}),'reject unrequested option evidence');
check(!api.validCPUOffenseEvidence({...receipt,offensiveEvidence:[{...e,playerId:'lb'}]},input),'reject wrong position');
check(!api.validCPUOffenseEvidence({...receipt,playLog:[{result:'HANDOFF'}]},input),'reject wrong play');
check(api.applyCPUOffenseEvidence(c,{clockDetail:{opponentSource:'physics',offensiveEvidence:[e,{...e,playerId:'te'}]}})===2,'WR and TE transactions');
check(wr.positionMatchups.teams.BUF['option-space'].outside.n===1&&te.positionMatchups.teams.BUF['option-space'].outside.n===1,'receiver memory isolated');
const info={defensiveTraits:{cv:[{id:'lb'},{id:'cb'}],ru:[]}},run={result:'HANDOFF',deadReason:'TACKLED',gain:2,tacklers:[0,0,1,99]},ctx={year:1,snapId:'1:1:4',opponent:'BUF',down:1,need:10};
check(api.recordCPUDefensiveRunEvidence(club,info,run,ctx)===1,'actual LB tackle');
check(lb.positionMatchups.teams.BUF['def-run'].recognition.n===1&&!cb.positionMatchups,'no blanket defensive credit');
check(api.recordCPUDefensiveRunEvidence(club,info,run,ctx)===0,'duplicate tackle');
check(api.recordCPUDefensiveRunEvidence(club,{...info,tracking:true},run,{...ctx,snapId:'1:1:5'})===0,'no tracked replay');
check(api.recordCPUDefensiveRunEvidence(club,info,{...run,deadReason:'OUT OF BOUNDS'},{...ctx,snapId:'1:1:5'})===0,'non-tackle excluded');
const qbProfile=[2.8,15,8,0,90,1,7.2],receivers=Array.from({length:5},()=>['CPU',3,65,8,0,9.2,{},75,75]),base={available:120,team:'KC',qb:{id:'qb',processing:75},qbProfile,receivers,blockRatings:[0,0,0,0,0],blockRecognition:[75,75,75,75,75],hybridRunReads:true,hybridTrenches:true,hybridReceiverReads:true,spot:25,quarter:1,seconds:900,lead:0,runRate:.20,neutralPace:33,defensiveTraits:{},offensiveLearning:{receivers:[{id:'w0',pos:'WR'},{id:'w1',pos:'WR'},{id:'t2',pos:'TE'},{id:'w3',pos:'WR'},{id:'r4',pos:'RB'}],line:['LT','LG','C','RG','RT'].map(pos=>({id:pos,pos}))}};
let observations=0,drives=0,slots=new Set();
for(let seed=99821;seed<99829;seed++){const neutral={...base,seed},experimental={...neutral,cpuOptionRoutes:true},a=worker.simulateOpponentDrive(neutral),b=worker.simulateOpponentDrive(experimental);if(oldWorker)check(JSON.stringify(a)===JSON.stringify(oldWorker.simulateOpponentDrive(neutral)),'legacy policy parity');check(api.validCPUOffenseEvidence(b,experimental),'physical option receipt valid');for(const v of b.offensiveEvidence)if(v.context?.startsWith('option-')){observations++;slots.add(v.playerId)}drives++;if(observations>=2&&slots.size>=2)break;}
check(observations>0,'actual receiver option observations');
return {checks,drives,observations,slots:[...slots]};

}
console.log(verify());
