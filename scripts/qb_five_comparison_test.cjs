'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
function verify(s,profile){
 const a=s.split('\n'),get=n=>{const i=a.findIndex(l=>l.startsWith('function '+n+'('));if(i<0)throw Error(n);return a[i].endsWith('}')?a[i]:a.slice(i,a.findIndex((l,j)=>j>i&&l==='}')+1).join('\n')};
 const api=new Function('const cl=(v,a,b)=>Math.max(a,Math.min(b,v));'+['rankQBStyles','rankQBPerformance','qbStyleSample','dailyStyleDecision','gameRating','dailyStyleReferences'].map(get).join('\n')+';return {rankQBStyles,rankQBPerformance,qbStyleSample,dailyStyleDecision,dailyStyleReferences}')();
 const good={attempts:5,completions:5,passYds:85,td:2,picks:0,readCount:5,releaseSum:12,tight:1,depthSum:40},bad={...good,completions:1,passYds:4,td:0,picks:3},r=api.rankQBStyles(api.qbStyleSample(good).u,profile.qbs,profile.qbTeams,5);
 assert(r.length>=24);const high=api.rankQBPerformance(good,r)[0],low=api.rankQBPerformance(bad,r)[0];assert(high.name!==low.name);assert(high.referenceRating>low.referenceRating);assert.equal(api.rankQBPerformance({...good,attempts:0},r).length,0);
 const replay=api.rankQBPerformance(good,r)[0];assert.equal(replay.name,high.name);assert.equal(api.qbStyleSample({readCount:0},[]),null);
 const intent={release:1.2,target:{x:3,z:14},sep:.9};
 for(const event of [{result:'COMPLETE',actualSeparation:3},{result:'INCOMPLETE',offTarget:true},{result:'INTERCEPTION',actualSeparation:0}]){
  assert.deepEqual(api.dailyStyleDecision({...intent,...event}),{time:1.2,depth:14,tight:true});
 }
 assert.deepEqual(api.dailyStyleDecision({...intent,sep:1.01}),{time:1.2,depth:14,tight:false});
 assert.equal(api.dailyStyleDecision({...intent,sep:Infinity}),null);
 assert(s.includes('DAILY FIVE · QB STYLE')&&!s.includes('CLOSEST PERFORMANCE REFERENCE'));assert.deepEqual(api.dailyStyleReferences([{name:'one',distance:1},{name:'two',distance:1.20},{name:'three',distance:1.201}]).map(x=>x.name),['one','two']);assert.deepEqual(api.dailyStyleReferences([]),[]);assert(s.includes('e.styleSeparation=Number.isFinite'));assert(s.includes('sessionStats=blankStats();sessionHistory=[];sessionPlays=[]'));
 return {passed:true,references:r.length,high:{name:high.name,rating:high.rating,reference:high.referenceRating},low:{name:low.name,rating:low.rating,reference:low.referenceRating},style:r[0].name,deterministic:true};
}
module.exports=verify;if(require.main===module){const root=path.join(__dirname,'..');console.log(verify(fs.readFileSync(path.join(root,'index.html'),'utf8'),JSON.parse(fs.readFileSync(path.join(root,'data/profiles/2026.json'),'utf8')).profile));}
