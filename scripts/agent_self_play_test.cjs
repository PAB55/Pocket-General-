'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
function load(s){
 const a=s.split('\n'),get=n=>{const i=a.findIndex(l=>l.startsWith('function '+n+'('));if(i<0)throw Error(n);return a[i].endsWith('}')?a[i]:a.slice(i,a.findIndex((l,j)=>j>i&&l==='}')+1).join('\n')};
 const names=['chooseAgentAction','observeDecisionAgent','validOpponentTimeoutBudget','opponentMustStopClock','finalFourthMustContinue','opponentQBContext','opponentQBDecision','defenseTechniqueMatchup','opponentPossession','samplePuntPlacement','selfPlayRoster','selfPlayPossession','runAgentSelfPlay','hash32','rng','receivingSpot','playerArchetypeCatalog','intelligenceKey','playerDevelopmentProfile','legacyPlayerDevelopmentStyle','qbDevelopmentStyle','opponentIdentity','rosterDefense','overall'];
 return new Function("const cl=(v,a,b)=>Math.max(a,Math.min(b,v)),calibrationTeam=()=>null,snapCalibration=null,opponent=()=> 'KC',betweenPlayBurn=()=>({burn:25});"+a.find(l=>l.startsWith("const PUNT_PLACEMENT_2026="))+"\n"+names.map(get).join('\n')+';return {runAgentSelfPlay,selfPlayRoster,selfPlayPossession,defenseTechniqueMatchup}')();
}
function verify(s){
 const api=load(s),train=api.runAgentSelfPlay(7,240,120),again=api.runAgentSelfPlay(7,240,120);
 assert.equal(JSON.stringify(train),JSON.stringify(again));assert.equal(train.heldOutSimulations,480);assert(train.training.qbDecisions>0&&train.training.defenderDecisions>0);
 assert(train.trained.qb.decisionAgent);assert(train.trained.defense.every(p=>p.decisionAgent));
 assert(api.defenseTechniqueMatchup('Speed rusher','deep')>api.defenseTechniqueMatchup('Speed rusher','quick'));assert(api.defenseTechniqueMatchup('Press-man corner','quick')>api.defenseTechniqueMatchup('Press-man corner','deep'));
 const held=api.selfPlayRoster('unseen'),before=JSON.stringify(held);api.selfPlayPossession(held.qb,held.defense,'eval:unseen',false);assert.equal(JSON.stringify(held),before);
 for(const e of Object.values(train.evaluation)){assert.equal(e.drives,120);assert(e.meanQBReward>=0&&e.meanQBReward<=1);assert(e.defenderWinRate>=0&&e.defenderWinRate<=1);assert.equal(e.quick+e.intermediate+e.deep,e.attempts);}
 assert(s.includes('data-selfplay="1"'));return {passed:true,training:train.training,heldOutSimulations:train.heldOutSimulations,offenseDelta:train.offenseDelta,defenseDelta:train.defenseDelta,evaluation:train.evaluation};
}
module.exports={verify,load};if(require.main===module){const source=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');console.log(JSON.stringify(verify(source),null,2));}
