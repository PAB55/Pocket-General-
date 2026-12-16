'use strict';
function verify(source,workerSource){
 const get=(text,n)=>{const a=text.split('\n'),i=a.findIndex(l=>l.startsWith('function '+n+'('));if(i<0)throw Error(n);return a[i].endsWith('}')?a[i]:a.slice(i,a.findIndex((l,j)=>j>i&&l==='}')+1).join('\n');};
 const names=['chooseAgentAction','opponentQBDecision','opponentQBContext','observeDecisionAgent','applyOpponentAgentEvidence','playerArchetypeCatalog','opponentPhysicsInput'];
 const stubs="const cl=(x,a,b)=>Math.max(a,Math.min(b,x)),opponent=c=>c.opp,rosterReceiver=(p,b)=>b,opponentIdentity=()=>({runRate:.43,neutralPace:33}),opponentDefensiveTraits=()=>null,cognitiveRating=()=>75,snapCalibration=null;";
 const api=new Function(stubs+names.map(n=>get(source,n)).join('\n')+';return {'+names.join(',')+'}')();
 const mirror=['chooseAgentAction','opponentQBDecision'];for(const n of mirror)if(get(source,n)!==get(workerSource,n))throw Error('Worker drift: '+n);
 let checks=0;const check=(x,m)=>{if(!x)throw Error(m);checks++;};
 const qb={id:'q',pos:'QB',attrs:{processing:75}},other={id:'q2',pos:'QB'},club={roster:[qb,other],depth:['q']},camp={year:1,week:1,team:'BUF',opp:'KC',cpuLeague:{clubs:{KC:club}},quarter:1,seconds:900},obs=(n,action='deep',reward=1)=>({team:'KC',playerId:'q',context:'qb-long',action,reward,snapId:'drive:'+n}),apply=(rows,src='physics',c=camp)=>api.applyOpponentAgentEvidence(c,{clockDetail:{opponentSource:src,qbAgentEvidence:rows}});
 const random=()=>.5;
 check(api.opponentQBDecision(qb,'qb-long',random)==='intermediate','cold baseline');
 apply([obs(-1)],'statistical');check(!qb.matchupMemory,'statistical fallback does not teach opponent memory');
 for(let n=0;n<11;n++)apply([obs(n)]);
 check(qb.matchupMemory.teams.BUF['qb-long'].deep.n===11,'11 physical observations');
 let input=api.opponentPhysicsInput(camp,25,12,120),cold={...input.qb,decisionAgent:null};
 check(api.opponentQBDecision(cold,'qb-long',random)==='intermediate','small sample does not change play selection');
 for(let n=11;n<51;n++)apply([obs(n)]);
 input=api.opponentPhysicsInput(camp,25,12,120);const chosen={...input.qb,decisionAgent:null};
 check(api.opponentQBDecision(chosen,'qb-long',random)==='deep','matchup experience can change action');
 check(api.opponentQBDecision(chosen,'qb-short',random)==='quick','situation isolation');
 check(!api.opponentPhysicsInput({...camp,team:'MIA'},25,12,120).qb.matchupContexts,'opponent isolation');
 check(!other.matchupMemory,'player isolation');
 const frozen=JSON.stringify(qb);apply([obs(50)]);check(JSON.stringify(qb)===frozen,'duplicate receipt rejected');
 apply([obs(51)],'physics',{...camp,team:'__proto__'});check(Object.keys(qb.matchupMemory.teams).length===1,'invalid opponent rejected');
 apply([obs(52,'intermediate',0)]);check(qb.matchupMemory.teams.BUF['qb-long'].intermediate.n===1,'separate action counts');
 const saved=JSON.parse(JSON.stringify(qb));const restored=api.opponentPhysicsInput({...camp,cpuLeague:{clubs:{KC:{roster:[saved],depth:['q']}}}},25,12,120).qb;
 check(api.opponentQBDecision({...restored,decisionAgent:null},'qb-long',random)==='deep','save roundtrip');
 const base={processing:75},invalid={...base,matchupContexts:{'qb-long':{deep:{n:100,mean:Infinity}}}};
 check(api.opponentQBDecision(invalid,'qb-long',random)===api.opponentQBDecision(base,'qb-long',random),'invalid memory ignored');
 const strong={...base,matchupContexts:{'qb-long':{deep:{n:10000,mean:1}}}};
 check(api.chooseAgentAction(strong,'qb-long',['quick','deep'],random,{quick:.4,deep:0})==='quick','bounded influence cannot overpower strong prior');
 const workerAPI=new Function(mirror.map(n=>get(workerSource,n)).join('\n')+';return opponentQBDecision')();
 for(const p of [base,cold,chosen,strong,invalid])for(const context of ['qb-short','qb-long','qb-redzone','qb-late','qb-normal'])check(workerAPI(p,context,random)===api.opponentQBDecision(p,context,random),'worker choice parity');
 return {checks,mirroredFunctions:mirror.length,scope:'Extracted production policy and receipt code, synthetic matchup samples; no calibration or full game proof'};
}
module.exports=verify;
if(require.main===module){const fs=require('node:fs'),path=require('node:path'),root=path.join(__dirname,'..');console.log(verify(fs.readFileSync(path.join(root,'index.html'),'utf8'),fs.readFileSync(path.join(root,'engine/simulation-worker.js'),'utf8')));}
