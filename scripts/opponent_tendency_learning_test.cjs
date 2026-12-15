'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
function verify(s){
 const a=s.split('\n'),get=n=>{const i=a.findIndex(x=>x.startsWith('function '+n+'('));if(i<0)throw Error(n);return a[i].endsWith('}')?a[i]:a.slice(i,a.findIndex((x,j)=>j>i&&x==='}')+1).join('\n')};
 const api=new Function(['adaptiveDefenseBucket','defenseLearningUpdate','learnedCoverageWeights'].map(get).join('\n')+';return {defenseLearningUpdate,learnedCoverageWeights}')(),state={down:1,need:10,spot:40},prior=['Cover 0 blitz','Cover 1','Cover 2','Cover 3','Cover 4','Cover 6','Cover 9','Tampa 2','Cover 1 Robber','Cover 3 Sim Pressure'].map(n=>[n,10]);
 const base={...state,team:'BUF',result:'COMPLETE',gain:5,depth:5},make=(extra,n=110)=>{const c={};for(let i=0;i<n;i++)api.defenseLearningUpdate(c,{...base,coverage:prior[i%prior.length][0],...extra,snapId:'t:'+i});return c;},weights=c=>Object.fromEntries(api.learnedCoverageWeights(prior,state,c.defenseLearning,'BUF'));
 const fast=make({release:1.3,location:'middle',targetX:0,family:'quick'}),slow=make({release:3.4,targetX:20,family:'deep'}),run=make({result:'HANDOFF',depth:null,family:'interior'}),wide=make({result:'HANDOFF',depth:null,family:'perimeter'}),legacy=make({});
 const aFast=weights(fast),aSlow=weights(slow),aRun=weights(run),aWide=weights(wide),aLegacy=weights(legacy);
 assert(aSlow['Cover 0 blitz']>aFast['Cover 0 blitz']);assert(aFast['Cover 1 Robber']>aLegacy['Cover 1 Robber']);assert(aRun['Cover 1']>10);assert(aWide['Cover 2']>aRun['Cover 2']);
 assert(!api.defenseLearningUpdate(fast,{...base,coverage:'Cover 3',snapId:'t:3'}));assert.equal(fast.defenseLearning.rows.length,110);
 assert.deepEqual(weights(JSON.parse(JSON.stringify(fast))),aFast);
 assert.deepEqual(api.learnedCoverageWeights(prior,state,make({release:1.2},7).defenseLearning,'BUF'),prior);
 for(const x of [aFast,aSlow,aRun,aWide,aLegacy])for(const [k,w] of prior)assert(x[k]>=w*.8-1e-9&&x[k]<=w*1.35+1e-9);
 assert(s.includes('family:[\'HANDOFF\',\'QB RUN\'].includes(e.result)'));assert(s.includes('if(isCampaign()&&camp&&source&&!source.coverage)'));assert(!get('learnedCoverageWeights').includes('recentConcepts'));
 return {passed:true,fastVsSlow:aFast['Cover 0 blitz']<aSlow['Cover 0 blitz'],runAdjustment:aRun['Cover 1'],perimeterAdjustment:aWide['Cover 2'],duplicateRejected:true,legacyCompatible:true,priorSupportPreserved:true,postSnapOnly:true,weights:{fast:aFast,slow:aSlow,interior:aRun,perimeter:aWide}};
}
module.exports=verify;if(require.main===module)console.log(verify(fs.readFileSync(path.join(__dirname,'../index.html'),'utf8')));
