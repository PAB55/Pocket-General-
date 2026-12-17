'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
function verify(source){
 const a=source.split('\n'),get=n=>{const i=a.findIndex(l=>l.startsWith('function '+n+'('));if(i<0)throw Error(n);return a[i].endsWith('}')?a[i]:a.slice(i,a.findIndex((x,j)=>j>i&&x==='}')+1).join('\n')};
 const api=new Function('const readStore=()=>({enabled:false});'+['trainedCoverageWeights','trainedCoverageEnabled'].map(get).join('\n')+';return {trainedCoverageWeights,trainedCoverageEnabled}')();
 const prior=[['Cover 3',24],['Cover 4',12],['Cover 0 blitz',7],['Tampa 2',8]],state={down:1,need:10,spot:35},frozen=JSON.stringify(prior),off=api.trainedCoverageWeights(prior,state,false),on=api.trainedCoverageWeights(prior,state,true);
 assert.equal(JSON.stringify(off),frozen);assert.equal(JSON.stringify(prior),frozen);assert(!api.trainedCoverageEnabled());assert(on[1][1]>12&&on[2][1]<7);assert.equal(on[3][1],8);assert.equal(on[0][1],24);
 for(let i=0;i<prior.length;i++){assert.equal(on[i][0],prior[i][0]);assert(on[i][1]>=prior[i][1]*.8-1e-9&&on[i][1]<=prior[i][1]*1.25+1e-9);}
 assert.equal(JSON.stringify(api.trainedCoverageWeights(prior,{},true)),frozen);assert.equal(JSON.stringify(api.trainedCoverageWeights(prior,state,true)),JSON.stringify(on));assert(source.includes('if(state&&isCampaign()&&camp){if(!modeled.coverage)'));
 assert(source.includes('originalCoverage:source.coverage??null,originalRush:source.rush??null,coverage:modeled.coverage'));
 assert(source.includes('Experimental · trained coverage prior'));
 assert(source.includes("trainedCoverageWeights(learnedCoverageWeights(t.weights,state,camp.defenseLearning,team),state,trainedCoverageEnabled())"));assert(source.includes("id=\"vtraineddef\""));return {passed:true,defaultOff:true,rollback:true,bounded:true,contextual:true,historicalProvenancePreserved:true};
}
module.exports=verify;if(require.main===module)console.log(verify(fs.readFileSync(path.join(__dirname,'../index.html'),'utf8')));
