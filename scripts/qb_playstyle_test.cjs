'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=__dirname+'/..',source=fs.readFileSync(root+'/index.html','utf8'),lines=source.split('\n');
function fn(n){const i=lines.findIndex(l=>l.startsWith('function '+n+'('));assert(i>=0,n);return lines[i].endsWith('}')?lines[i]:lines.slice(i,lines.findIndex((l,j)=>j>i&&l==='}')+1).join('\n')}
const window={};vm.runInNewContext(fs.readFileSync(root+'/data/qb-playstyle-2026.js','utf8'),{window});const pack=JSON.parse(JSON.stringify(window.PG_QB_PLAYSTYLE));
const api=new Function('const cl=(v,a,b)=>Math.max(a,Math.min(b,v));const safeHistory=String,portraitHTML=()=>"",qbPortraitURL=()=>"";'+['qbPlayStyleSample','qbPlayStyleRank','qbPlayStyleModel','qbPlayStyleReason','qbPlayStyleComparisonHTML','qbOutcomeRates','gameRating'].map(fn).join('\n')+';return {qbPlayStyleSample,qbPlayStyleRank,qbPlayStyleModel,qbPlayStyleReason,qbPlayStyleComparisonHTML}')();
assert.equal(pack.totalDropbacks,16406);assert.equal(pack.joinedDropbacks,14272);assert.equal(Object.keys(pack.refs).length,36);assert.equal(pack.minDropbacks,150);
for(const [name,r] of Object.entries(pack.refs)){
 assert(r.n>=150);assert.equal(r.counts.reduce((a,b)=>a+b,0),r.n);
 const ranks=api.qbPlayStyleRank(r,pack);assert.equal(ranks.length,36);assert(ranks.some(x=>x.name===name&&Math.abs(x.gap)<1e-9));
}
const keys=['styleDBSack','styleDBScramble','styleDBUnassigned','styleDBPick','styleDBShortRB','styleDBBehind','styleDBShort','styleDBMiddle','styleDBDeep'];
const fixture=(x)=>({attempts:x.slice(2).reduce((a,b)=>a+b,0),sacks:x[0],scrambleAtt:x[1],away:x[2],picks:x[3],styleDBN:x.reduce((a,b)=>a+b,0),...Object.fromEntries(keys.map((k,i)=>[k,x[i]])),readCount:x.slice(3).reduce((a,b)=>a+b,0),depthSum:12,snaps:5,points:800,completions:2,passYds:25,td:0});
for(const x of [[1,1,1,1,1,0,0,0,0],[0,0,0,0,2,0,1,1,1],[5,0,0,0,0,0,0,0,0],[0,5,0,0,0,0,0,0,0],[0,0,5,0,0,0,0,0,0]]){
 const st=fixture(x),snap=JSON.stringify(st),sample=api.qbPlayStyleSample(st);assert.deepEqual(sample.counts,x);
 const z=api.qbPlayStyleModel(st,'2026',pack);assert(z&&z.ranks.length===36&&z.sensitivity.total===5);
 assert(api.qbPlayStyleModel({...st,styleDBN:4},'2026',pack)===null);assert(api.qbPlayStyleModel(st,'2025',pack)===null);
 const html=api.qbPlayStyleComparisonHTML({playStyle:z},st,true,'Final sample',st);
 assert(html.includes('CLOSEST PLAY-STYLE REFERENCE')&&html.includes(z.ranks[0].name)&&html.includes('5 recorded dropbacks')&&html.includes('not a proven player match')&&html.includes('Compare play-style evidence')&&html.includes('Held-out actual five-dropback samples')&&!html.includes('NaN'));
 const reason=api.qbPlayStyleReason(z);assert(reason.count>0&&reason.share>0);
 assert.equal(JSON.stringify(st),snap);
}
const held=pack.holdout.testBlocks[0];assert(held.samples===726&&held.fullTop1<held.samples*.1&&held.fullTop3>held.depthTop3);
assert.equal(api.qbPlayStyleSample(fixture([0,0,0,0,0,0,0,0,0])),null);
const missing=fixture([1,1,1,1,1,0,0,0,0]);delete missing.styleDBShortRB;assert.equal(api.qbPlayStyleSample(missing),null);
console.log(JSON.stringify({refs:36,dropbacks:14272,selfRanks:true,noTargetSamples:true,heldout:pack.holdout,noMutation:true}));
// Exercise the actual stat recorder, not merely an assembled comparison fixture.
const track=new Function('const goal=()=>80,s=["FIX","1st",10,20],extended=false,eyes=[],protectionChanged=false,motionLog=[],aud=0,hot={},footballReadValue=()=>0,receiverRole=i=>i===4?"RB":"WR",recordFranchiseSpecialTeams=()=>{};'+fn('blankStats')+';'+fn('recordStats')+';return {blankStats,recordStats}')();
const st=track.blankStats(),pass=(i,depth,result='COMPLETE')=>({i,result,gain:5,score:150,release:1,target:{z:depth},type:'bullet',sep:2,read:10,timing:10,pass:10,eyeScore:10,chains:10});
const events=[{i:-1,result:'SACK',gain:-3,score:0},{i:-1,result:'SCRAMBLE',gain:4,score:80},{i:-1,result:'THROW AWAY',gain:0,score:25},pass(2,12,'INTERCEPTION'),pass(4,4),pass(1,-2),pass(1,4,'INCOMPLETE'),pass(0,12),pass(3,25),{i:-1,result:'QB RUN',gain:3,score:30},{i:-1,result:'HANDOFF',gain:3,score:30}];
for(const e of events)track.recordStats(st,e);
assert.deepEqual(api.qbPlayStyleSample(st).counts,Array(9).fill(1));assert.equal(st.styleDBN,9);assert.equal(st.snaps,11);assert.equal(st.attempts+st.sacks+st.scrambleAtt,9);
console.log('Actual stat recorder: all nine categories once; excluded designed QB run and handoff; denominator reconciled.');
const split=new Function('const franchiseUniqueFinal=()=>true;'+fn('franchiseQBStyleSplit')+';return franchiseQBStyleSplit')();
const finished={points:7,opp:3,stats:st},season=split({results:[finished,finished]},'regular');assert.equal(season.qualified,2);assert.deepEqual(api.qbPlayStyleSample(season.stats).counts,Array(9).fill(2));
const historic={...st};delete historic.styleDBN;
const mixed=split({results:[finished,{...finished,stats:historic}]},'regular');assert.equal(mixed.qualified,2);assert.equal(api.qbPlayStyleSample(mixed.stats),null);
console.log('Qualified Franchise summaries pool complete dropbacks and reject partial legacy counts without rejecting the game.');
// The real full-model comparison restores the named rank alternatives,
// preserving the existing ranks and using each reference's own denominator.
const trioFixture=fixture([0,0,0,1,1,0,2,1,0]),trio=api.qbPlayStyleModel(trioFixture,'2026',pack),beforeTrio=JSON.stringify(trio);
const ranked=trio.ranks.slice(0,3),trioHTML=api.qbPlayStyleComparisonHTML({playStyle:trio},trioFixture,true,'Final sample',trioFixture);
assert.deepEqual(ranked.map(r=>r.name),['Matthew Stafford','Joe Burrow','Jacoby Brissett']);
assert.deepEqual(ranked.map(r=>r.gap.toFixed(2)),['23.37','26.15','26.64']);
for(let i=0;i<ranked.length;i++){
 const r=ranked[i];assert(trioHTML.includes((i+1)+'. '+r.name+' · '+r.team));assert(trioHTML.includes(r.gap.toFixed(2)+' pp'));
}
assert(trioHTML.includes('First-to-third gap separation: 3.27 pp')&&trioHTML.includes('One recorded dropback contributes 20.0 pp'));
assert(trioHTML.includes('OTHER CLOSEST REFERENCES · OBSERVED CATEGORIES')&&trioHTML.includes('You / Joe Burrow')&&trioHTML.includes('20.0% / 1.4%')&&trioHTML.includes('40.0% / 34.9%'));
assert.equal(JSON.stringify(trio),beforeTrio);
console.log('Named top three and each denominator restored; ranking and sample unchanged.');
// Visual-only comparison; every rendered segment uses the actual stored count
// and its own denominator, never a made-up similarity or confidence score.
const blocks=[...trioHTML.matchAll(/<div class="qb-style-mix"[^>]*>(.*?)<\/div>/g)].map(m=>m[1]);
assert.equal(blocks.length,4);
const actualMixes=[{counts:trio.counts,n:trio.n},...ranked];
for(let i=0;i<blocks.length;i++){
 const segs=[...blocks[i].matchAll(/data-mix-category="(\d+)" data-mix-count="(\d+)" style="width:([\d.eE+-]+)%"/g)],expected=actualMixes[i];let sum=0;
 for(const seg of segs){const [_,k,n,w]=seg;assert.equal(Number(n),expected.counts[Number(k)]);assert(Math.abs(Number(w)-100*Number(n)/expected.n)<1e-9);sum+=Number(n);}
 assert.equal(sum,expected.n);
}
assert(trioHTML.includes('PASSING PERFORMANCE · YOU /')&&trioHTML.includes('legacy mix includes interception frequency.')&&trioHTML.includes('Your dropback mix'));
assert(!api.qbPlayStyleComparisonHTML({playStyle:trio},trioFixture,true,'Final',null).includes('qb-style-outcome-grid'));
console.log('All four visual distribution bars reconcile exactly; results comparison preserves existing style ranks and denominator.');
// Actual finish() must pass the current full session ledger, not only
// targeted-throw history, so Coach/free play uses the same dropback denominator as its badge.
assert(source.includes("comparison(sessionHistory,isCampaign()?camp.gameStats:sessionStats,false,isCampaign()?'Current game':'Current session',isCampaign()?camp.gameStats:sessionStats)"));
console.log('Current-session report routes complete dropback ledger to style comparison, rather than target-only fallback.');

// Current intent comparison uses the same target category for a completion,
// miss or interception. Legacy counts and outcomes remain distinct.
const makeIntent=(result,idx,depth)=>{
 const a=track.blankStats();for(let j=0;j<4;j++)track.recordStats(a,pass(1,7,'COMPLETE'));
 track.recordStats(a,pass(idx,depth,result));return a;
};
for(const [i,depth] of [[4,-3],[2,-2],[4,7],[3,7],[1,14],[0,28]]){
 const cases=['COMPLETE','INCOMPLETE','INTERCEPTION'].map(result=>makeIntent(result,i,depth));
 const models=cases.map(a=>api.qbPlayStyleModel(a,'2026',pack));
 assert(models.every(m=>m.intent&&m.counts.length===8&&m.n===5));
 assert.deepEqual(models[0].counts,models[1].counts);assert.deepEqual(models[0].counts,models[2].counts);
 const ranks=m=>m.ranks.map(r=>[r.name,r.gap]);assert.deepEqual(ranks(models[0]),ranks(models[2]));
 assert.equal(cases[0].completions,5);assert.equal(cases[1].completions,4);assert.equal(cases[2].picks,1);
 const html=api.qbPlayStyleComparisonHTML({playStyle:models[2]},cases[2],true,'Daily five',cases[2]);
 assert(html.includes('Intercepted passes retain the attempted receiver/depth category'));
 assert(html.includes('known passer ranked first in 40/726')&&html.includes('top three in 110/726'));
 assert(html.includes('passing results do not select the style reference.'));
}
const valid=makeIntent('INTERCEPTION',4,7),oldPick={...valid};
for(const k of ['styleDBPickUnassigned','styleDBPickShortRB','styleDBPickBehind','styleDBPickShort','styleDBPickMiddle','styleDBPickDeep'])delete oldPick[k];
assert.equal(api.qbPlayStyleModel(oldPick,'2026',pack).intent,false);
const oldZero=makeIntent('INCOMPLETE',4,7);for(const k of Object.keys(valid).filter(k=>/^styleDBPick[A-Z]/.test(k)))delete oldZero[k];
assert.equal(api.qbPlayStyleModel(oldZero,'2026',pack).intent,true);
const combines=[{points:7,opp:3,stats:valid},{points:7,opp:3,stats:valid}];
assert.equal(api.qbPlayStyleModel(split({results:combines},'regular').stats,'2026',pack).intent,true);
assert.equal(api.qbPlayStyleModel(split({results:[combines[0],{...combines[1],stats:oldPick}]},'regular').stats,'2026',pack).intent,false);
for(const [name,r] of Object.entries(pack.refs)){assert.equal(r.intentCounts.length,8);assert.equal(r.intentCounts.reduce((a,b)=>a+b,0),r.n);const ranks=api.qbPlayStyleRank({n:r.n,counts:r.intentCounts,mean:r.mean},pack);assert(ranks.some(x=>x.name===name&&x.gap<1e-9));}
console.log('Outcome-independent intended target comparison: six throws, three results each; exactly same categories and ranks, actual result stats preserved; legacy/mixed save fallback and 36 actual profiles verified.');
