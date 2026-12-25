'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
function verify(s){
 const a=s.split('\n'),get=n=>{const i=a.findIndex(l=>l.startsWith('function '+n+'('));if(i<0)throw Error(n);return a[i].endsWith('}')?a[i]:a.slice(i,a.findIndex((l,j)=>j>i&&l==='}')+1).join('\n')};
 const names=['chooseAgentAction','observeDecisionAgent','validOpponentTimeoutBudget','opponentMustStopClock','finalFourthMustContinue','opponentQBContext','opponentQBDecision','applyOpponentAgentEvidence','defenseTechniqueMatchup','opponentPossession','samplePuntPlacement','hash32','rng','receivingSpot','playerArchetypeCatalog','playerDevelopmentProfile','legacyPlayerDevelopmentStyle','qbDevelopmentStyle'];
 const api=new Function("const cl=(v,a,b)=>Math.max(a,Math.min(b,v)),calibrationTeam=()=>null,snapCalibration=null,opponentIdentity=()=>({runRate:.35,neutralPace:30}),opponent=()=> 'OPP',rosterDefense=()=>76,betweenPlayBurn=()=>({burn:20});"+a.find(l=>l.startsWith("const PUNT_PLACEMENT_2026="))+"\n"+names.map(get).join('\n')+';return {chooseAgentAction,observeDecisionAgent,opponentQBContext,opponentQBDecision,applyOpponentAgentEvidence,opponentPossession}')();
 const qb={id:'q',pos:'QB'},other={id:'q2',pos:'QB'},def={id:'d',pos:'EDGE',attrs:{rush:80}},random=()=>.5;
 assert.equal(api.opponentQBContext(3,12,30,false,0),'qb-long');assert.equal(api.opponentQBContext(1,10,85,false,0),'qb-redzone');assert.equal(api.opponentQBContext(1,10,25,true,-7),'qb-late');
 assert.equal(api.opponentQBDecision(qb,'qb-long',random),'intermediate');
 for(let i=0;i<60;i++){api.observeDecisionAgent(qb,'qb-long','deep',1,'a'+i);api.observeDecisionAgent(qb,'qb-long','intermediate',0,'b'+i);api.observeDecisionAgent(def,'def-pass','Power rusher',1,'c'+i);}
 assert.equal(api.opponentQBDecision(qb,'qb-long',random),'deep');assert.equal(api.opponentQBDecision(other,'qb-long',random),'intermediate');assert.equal(api.opponentQBDecision(qb,'qb-short',random),'quick');
 assert.equal(api.chooseAgentAction(def,'def-pass',['Speed rusher','Power rusher'],random),'Power rusher');assert(!api.observeDecisionAgent(qb,'qb-long','deep',1,'a59'));
 assert.equal(api.opponentQBDecision(JSON.parse(JSON.stringify(qb)),'qb-long',random),'deep');
 const state={year:1,week:1,team:'BUF',quarter:1,seconds:900,roster:[def],depth:['d'],cpuLeague:{clubs:{OPP:{roster:[qb],depth:['q']}}}};
 const before=JSON.stringify(state),possession=api.opponentPossession(state,25,123,360);assert.equal(JSON.stringify(state),before);assert(possession.qbAgentEvidence.length>0);assert(possession.qbAgentEvidence.every(x=>x.playerId==='q'&&x.reward>=0&&x.reward<=1));assert.equal(JSON.stringify(possession),JSON.stringify(api.opponentPossession(state,25,123,360)));
 api.applyOpponentAgentEvidence(state,{clockDetail:possession});const saved=JSON.stringify(qb);api.applyOpponentAgentEvidence(state,{clockDetail:possession});assert.equal(JSON.stringify(qb),saved);
 assert.equal(api.opponentPossession({...state,cpuLeague:null},25,123,360).qbAgentEvidence.length,0);
 return {passed:true,actions:possession.qbAgentEvidence.map(x=>x.action),individualDefensiveEvidence:possession.playerRoleEvidence.length,pureSimulation:true,contextIsolation:true,duplicateGuard:true,saveRoundtrip:true};
}
module.exports=verify;if(require.main===module)console.log(verify(fs.readFileSync(path.join(__dirname,'../index.html'),'utf8')));
