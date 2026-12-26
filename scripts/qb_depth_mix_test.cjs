'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const root=__dirname+'/..',source=fs.readFileSync(root+'/index.html','utf8'),lines=source.split('\n');
function fn(n){const i=lines.findIndex(l=>l.startsWith('function '+n+'('));assert(i>=0,n);return lines[i].endsWith('}')?lines[i]:lines.slice(i,lines.findIndex((l,j)=>j>i&&l==='}')+1).join('\n')}
const window={};vm.runInNewContext(fs.readFileSync(root+'/data/qb-depth-2026.js','utf8'),{window});const pack=JSON.parse(JSON.stringify(window.PG_QB_DEPTH));
const api=new Function('const cl=(v,a,b)=>Math.max(a,Math.min(b,v));const safeHistory=String,portraitHTML=()=>"",qbPortraitURL=()=>"";'+['qbDepthMixSample','qbDepthMixRank','qbDepthMixSensitivity','qbDepthMixModel','qbDepthMixHTML','gameRating','qbOutcomeRates','qbDepthOutcomeHTML','qbPatternComparisonHTML'].map(fn).join('\n')+';return {qbDepthMixSample,qbDepthMixRank,qbDepthMixModel,qbDepthMixHTML,gameRating,qbDepthOutcomeHTML,qbPatternComparisonHTML,qbOutcomeRates}')();
assert.equal(pack.totalTargeted,13920);assert.equal(pack.joinedTargets,13396);assert.equal(Object.keys(pack.refs).length,50);
const raw=[-1,0,9.9,10,20].map(depth=>({time:1,depth}));
assert.deepEqual(api.qbDepthMixSample(null,raw,5),[1,2,1,1]);
assert.equal(api.qbDepthMixSample(null,[],5),null);
const st={readCount:5,depthSum:38.9,styleDepthN:5,styleDepthBehind:1,styleDepthShort:2,styleDepthMiddle:1,styleDepthDeep:1,attempts:6,completions:4,passYds:65,td:1,picks:0};
assert.deepEqual(api.qbDepthMixSample(st,null,5),[1,2,1,1]);
assert.equal(api.qbDepthMixSample({...st,styleDepthN:4},null,5),null);
assert.equal(api.qbDepthMixSample({...st,styleDepthShort:3},null,5),null);
const snapshot=JSON.stringify([pack,st,raw]);
for(const [name,r] of Object.entries(pack.refs)){
 const ranks=api.qbDepthMixRank(r.counts,r.mean,pack);assert.equal(ranks.length,50);assert(ranks.some(x=>x.name===name&&Math.abs(x.mixGap)<1e-9&&x.meanGap===0));
 assert(r.outcome.attempts>=r.n);assert(Math.abs(Number(api.gameRating(r.outcome))-r.outcome.rating)<.051);
}
const model=api.qbDepthMixModel(null,raw,{count:5,u:[1.45,20,7.78]},'2026',pack);assert(model.ranks.length===50);
assert.equal(api.qbDepthMixModel(null,raw,{count:5,u:[1.45,20,7.78]},'2025',pack),null);
const m={count:5,u:[1.45,20,7.78],year:'2026',pattern:model};
const html=api.qbDepthMixHTML(m);assert(html.includes('one throw changes these shares by 20.0')&&html.includes('not a QB identity')&&html.includes('pp gap'));
const perf=api.qbDepthOutcomeHTML(m,st);assert(perf.includes('PASSING RESULTS · SEPARATE FROM STYLE')&&perf.includes(api.gameRating(st))&&perf.includes(model.ranks[0].name));
assert(model.sensitivity&&model.sensitivity.total===5);
const report=api.qbPatternComparisonHTML(m,st,true,'Final five-play sample',st);assert(report.includes('NFL QB THROWING PATTERN')&&report.includes('PASSING RESULTS · SEPARATE FROM STYLE')&&!report.includes('CLOSEST INTENDED-DEPTH REFERENCES'));assert(report.includes('Remove-one-throw check'));assert(report.includes('Completion')&&report.includes('Yards / attempt')&&report.includes('TD rate')&&report.includes('INT rate'));assert.deepEqual(api.qbOutcomeRates(st),[['Attempts','6'],['Completion','66.7%'],['Yards / attempt','10.8'],['TD rate','16.7%'],['INT rate','0.0%']]);
assert.equal(JSON.stringify([pack,st,raw]),snapshot);
console.log(JSON.stringify({profiles:50,targets:13396,allSelfReferences:true,ratingRecomputed:true,sample:model.ranks.slice(0,3).map(r=>({name:r.name,gap:r.mixGap,n:r.n})),noMutation:true}));
