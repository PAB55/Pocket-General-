'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
function verify(source,reference){
 const lines=source.split('\n'),get=n=>{
  const i=lines.findIndex(l=>l.startsWith('function '+n+'('));if(i<0)throw Error(n);
  return lines[i].endsWith('}')?lines[i]:lines.slice(i,lines.findIndex((l,j)=>j>i&&l==='}')+1).join('\n');
 };
 const api=new Function('const cl=(v,a,b)=>Math.max(a,Math.min(b,v));'+
  ['dailyQBReference','dailyDepthExamples','qbStyleSample','gameRating','dailyStyleReady'].map(get).join('\n')+
  '\nreturn {dailyQBReference,dailyDepthExamples,dailyStyleReady,gameRating}')();
 const stats={snaps:5,attempts:5,completions:3,passYds:34,td:0,picks:1,sacks:0,away:1,readCount:4,releaseSum:5,depthSum:32};
 const m=api.dailyQBReference(stats,reference);
 assert.equal(m.band,'intermediate');assert.equal(m.reference,reference.cohorts['4'].intermediate);
 assert.equal(m.rating,api.gameRating({...stats,attempts:4}));
 assert.notEqual(m.rating,api.gameRating(stats),'session rating includes throwaway');
 for(const [depth,band] of [[-2,'short'],[5.999,'short'],[6,'intermediate'],[11.999,'intermediate'],[12,'vertical']]){
  const n=api.dailyQBReference({...stats,depthSum:depth*4},reference);
  assert.equal(n.band,band);assert.equal(n.reference,reference.cohorts[4][band]);
 }
 assert.equal(api.dailyQBReference({...stats,readCount:0},reference).reference,null);
 assert.equal(api.dailyQBReference({...stats,readCount:2},reference).reference,null);
 assert.equal(api.dailyQBReference(stats,null).reference,null);
 assert.equal(api.dailyQBReference({...stats,readCount:5},reference).count,5);
 assert.equal(api.dailyQBReference({...stats,readCount:6},reference).reference,null);
 assert.equal(api.dailyQBReference({...stats,depthSum:Infinity},reference).reference,null);
 assert.deepEqual(api.dailyDepthExamples(7,{B:[0,0,7.6],A:[0,0,6.8],C:[0,0,9],D:[0,0,7.9]}).map(x=>x.name),['A','B']);
 assert.deepEqual(api.dailyDepthExamples(20,{A:[0,0,7]}),[]);
 for(let n=0;n<5;n++)assert.equal(api.dailyStyleReady('daily',n),false);
 assert.equal(api.dailyStyleReady('daily',5),true);
 assert(source.includes('if(final)return dailyQBComparison(stats)'));
 assert(!source.includes('CLOSEST PERFORMANCE REFERENCE'));
 let cells=0;
 for(const n of [3,4,5])for(const x of Object.values(reference.cohorts[n])){
  assert(x.windows>=100); cells++;
  for(const k of ['completions','yards','rating']){
   assert.equal(x[k].length,3);assert(x[k].every(Number.isFinite));assert(x[k][0]<=x[k][1]&&x[k][1]<=x[k][2]);
  }
  assert(x.completions[2]<=n&&x.completions[0]>=0&&x.rating[0]>=0&&x.rating[2]<=158.3);
 }
 return {matchedCohorts:cells,nflTargets:reference.eligibleTargets,exactTargetCount:true,throwawaysExcluded:true,sessionRatingUnchanged:true,noOnePlayMatch:true};
}
module.exports=verify;
if(require.main===module){
 const ref=new Function('const window={};'+fs.readFileSync(path.join(root,'data/benchmarks/qb-five-reference.js'),'utf8')+';return window.PG_QB_FIVE_REFERENCE')();
 console.log(verify(fs.readFileSync(path.join(root,'index.html'),'utf8'),ref));
}
