'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
function verify(s){
 const a=s.split('\n'),get=n=>{const i=a.findIndex(x=>x.startsWith('function '+n+'('));if(i<0)throw Error(n);return a[i].endsWith('}')?a[i]:a.slice(i,a.findIndex((x,j)=>j>i&&x==='}')+1).join('\n')};
 const api=new Function(['adaptiveDefenseBucket','defenseLearningUpdate','learnedCoverageWeights'].map(get).join('\n')+';return {defenseLearningUpdate,learnedCoverageWeights}')(),state={down:3,need:10,spot:50},prior=[['Cover 3',24],['Cover 4',24],['Cover 1 Robber',10]],c={},obs={...state,team:'BUF',coverage:'Cover 3',result:'COMPLETE',gain:25,depth:24};
 assert.deepEqual(api.learnedCoverageWeights(prior,state,null,'BUF'),prior);
 assert.equal(api.defenseLearningUpdate(c,{...obs,result:'PUNT'}),false);
 for(let i=0;i<7;i++)api.defenseLearningUpdate(c,obs);
 assert.deepEqual(api.learnedCoverageWeights(prior,state,c.defenseLearning,'BUF'),prior);
 for(let i=0;i<28;i++){api.defenseLearningUpdate(c,obs);api.defenseLearningUpdate(c,{...obs,coverage:'Cover 4',result:'INTERCEPTION',gain:0});}
 const learned=api.learnedCoverageWeights(prior,state,c.defenseLearning,'BUF');assert(learned[1][1]>learned[0][1],'effective coverage favored');assert(learned[0][1]<24,'failed coverage discounted');
 assert.deepEqual(api.learnedCoverageWeights(prior,state,c.defenseLearning,'BUF'),learned);
 for(let i=0;i<200;i++)api.defenseLearningUpdate(c,{...obs,coverage:'Cover 4',result:'INCOMPLETE',gain:0});
 assert.equal(c.defenseLearning.rows.length,120);
 for(let i=0;i<3;i++){let w=api.learnedCoverageWeights(prior,state,c.defenseLearning,'BUF')[i][1];assert(w>=prior[i][1]*.8-1e-9&&w<=prior[i][1]*1.35+1e-9,'bounds');}
 assert(s.includes('defenseLearningUpdate(camp,{...state,coverage:s[5]'),'update wired');
 assert(s.includes('if(isCampaign()){campaignAfterSnap(e)'),'campaign only');
 assert(!get('learnedCoverageWeights').includes('flight'),'no current flight');
 return {warmup:true,outcomeLearning:true,boundedHistory:true,deterministic:true,weightLimits:true,postSnapOnly:true,example:learned};
}
module.exports=verify;if(require.main===module)console.log(verify(fs.readFileSync(path.join(__dirname,'../index.html'),'utf8')));
