'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
function verify(s){
 const a=s.split('\n'),get=n=>{const i=a.findIndex(l=>l.startsWith('function '+n+'('));if(i<0)throw Error(n);return a[i].endsWith('}')?a[i]:a.slice(i,a.findIndex((l,j)=>j>i&&l==='}')+1).join('\n')};
 const api=new Function("const cl=(v,a,b)=>Math.max(a,Math.min(b,v)),calibrationTeam=()=>null,snapCalibration=null,opponentIdentity=()=>({runRate:.48,neutralPace:30}),opponent=()=> 'OPP',rosterDefense=()=>76,betweenPlayBurn=()=>({burn:20});"+a.find(l=>l.startsWith("const PUNT_PLACEMENT_2026="))+"\n"+['passBlockObservations','chooseAgentAction','observeDecisionAgent','validOpponentTimeoutBudget','opponentMustStopClock','finalFourthMustContinue','opponentQBContext','opponentQBDecision','applyOpponentAgentEvidence','defenseTechniqueMatchup','opponentPossession','samplePuntPlacement','hash32','rng','receivingSpot','playerArchetypeCatalog','observePositionAssignment','playerDevelopmentProfile','legacyPlayerDevelopmentStyle','qbDevelopmentStyle'].map(get).join('\n')+';return {passBlockObservations,opponentPossession,observePositionAssignment,playerDevelopmentProfile}')();
 const lt={id:'lt',pos:'LT'},c={id:'c',pos:'C'},rb={id:'rb',pos:'RB',receiverIndex:4};
 const frames=Array.from({length:181},(_,i)=>({ol:[{x:0,z:-1},{x:4,z:-1}],rx:[null,null,null,null,{x:8,z:-3}],ru:[{x:0,z:i<80?0:-4},{x:4,z:0},{x:8,z:-2}]}));
 const good=api.passBlockObservations([lt,c,null,null,null,rb],[0,1,5],frames,1,1/60);
 assert.equal(good.length,3);assert(good.every(e=>e.success));assert.equal(good[1].role,'Anchor');
 const late=api.passBlockObservations([lt,c,null,null,null,rb],[0,1,5],frames,2,1/60);
 assert.equal(late[0].success,false);assert.equal(late[1].success,true);assert.equal(api.passBlockObservations([lt],[0],frames,.5,1/60).length,0);
 const defense=['EDGE','DT','LB','CB','S'].map((pos,i)=>({id:'d'+i,pos,attrs:{rush:86,defense:86}})),state={roster:defense,depth:defense.map(p=>p.id),quarter:1,seconds:900,team:'BUF'};
 const first=api.opponentPossession(state,25,123,200),again=api.opponentPossession(state,25,123,200);
 assert.equal(JSON.stringify(first),JSON.stringify(again));assert(first.playerRoleEvidence.length>0);
 assert(first.playerRoleEvidence.every(e=>defense.some(p=>p.id===e.playerId)&&e.method==='modeled-possession-duel'&&typeof e.success==='boolean'));
 assert.equal(new Set(first.playerRoleEvidence.map(e=>e.playerId+':'+e.snapId)).size,first.playerRoleEvidence.length);
 assert.equal(api.opponentPossession({...state,roster:[],depth:[]},25,123,200).playerRoleEvidence.length,0);
 for(let i=0;i<25;i++)assert(api.observePositionAssignment(c,{playerId:'c',source:'individual-assignment',role:'Anchor',success:true},{snapId:String(i)}));
 assert.equal(api.playerDevelopmentProfile(c).primary,'Anchor');
 assert(s.includes('e.playerRoleEvidence=capturePassBlockEvidence(camp,e)'));assert(s.includes('e.clockDetail.playerRoleEvidence=possession.playerRoleEvidence||[]'));assert(s.includes('d.playerRoleEvidence=p.playerRoleEvidence||[]'));
 return {passed:true,passBlockExamples:late,defensiveAssignments:first.playerRoleEvidence.length,deterministic:true,anchor:api.playerDevelopmentProfile(c).primary};
}
module.exports=verify;if(require.main===module)console.log(verify(fs.readFileSync(path.join(__dirname,'../index.html'),'utf8')));
