'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const lines=fs.readFileSync(__dirname+'/../index.html','utf8').split('\n');
const fn=n=>{const i=lines.findIndex(l=>l.startsWith('function '+n+'('));assert(i>=0,n);return lines[i].endsWith('}')?lines[i]:lines.slice(i,lines.findIndex((l,j)=>j>i&&l==='}')+1).join('\n')};
const {franchiseQBStyleSplit,franchiseQBStyleSplitHTML,gameRating}=new Function(['franchiseUniqueFinal','franchiseQBStyleSplit','franchiseQBStyleSplitHTML','gameRating'].map(fn).join('\n')+';const cl=(x,l,h)=>Math.min(h,Math.max(l,x));const comparison=(samples,stats,final,label)=>label+" "+JSON.stringify(stats);return {franchiseQBStyleSplit,franchiseQBStyleSplitHTML,gameRating}')();
const stats={snaps:12,attempts:8,completions:5,passYds:63,td:1,picks:1,away:1,readCount:7,releaseSum:14,depthSum:42,tight:2};
const good=(week,s=stats)=>({week,points:21,opp:14,stats:{...s}});
const c={results:[good(1),good(2,{...stats,releaseSum:21,depthSum:70,tight:1,picks:0,passYds:100}),good(3,{...stats,away:undefined}),good(4),good(4),good(0),good(19)],postResults:[good(19,{...stats,passYds:80,readCount:8,away:0,releaseSum:16,depthSum:80,tight:0})],gameStats:{...stats,attempts:888,passYds:9999}};
const before=JSON.stringify(c);
let r=franchiseQBStyleSplit(c,'regular'),p=franchiseQBStyleSplit(c,'post');
assert.equal(r.saved,7);assert.equal(r.qualified,2);assert.equal(r.stats.attempts,16);assert.equal(r.stats.readCount,14);assert.equal(r.stats.releaseSum,35);assert.equal(r.stats.depthSum,112);assert.equal(r.stats.tight,3);assert.equal(r.stats.passYds,163);
assert.equal(p.saved,1);assert.equal(p.qualified,1);assert.equal(p.stats.readCount,8);assert.equal(p.stats.passYds,80);
assert(franchiseQBStyleSplitHTML(c,'regular').includes('2 of 7 saved regular-season game records qualified.'));
assert(franchiseQBStyleSplitHTML(c,'regular').includes('Regular-season finals · qualified games'));
assert(franchiseQBStyleSplitHTML(c,'post').includes('1 of 1 saved playoff game record qualified.'));
assert(franchiseQBStyleSplitHTML(c,'regular').includes('Current game excluded'));
assert(!franchiseQBStyleSplitHTML(c,'regular').includes('9999'));
assert.equal(JSON.stringify(c),before);
for(const bad of [{snaps:0},{attempts:13},{away:2},{readCount:9},{tight:8},{picks:3},{td:6},{passYds:NaN},{releaseSum:0},{depthSum:undefined},{completions:0},{snaps:NaN},{passYds:12.5}]){
 assert.equal(franchiseQBStyleSplit({results:[good(1,{...stats,...bad})]},'regular').qualified,0,JSON.stringify(bad));
}
const zero={snaps:12,attempts:0,completions:0,passYds:0,td:0,picks:0,away:0,readCount:0,releaseSum:0,depthSum:0,tight:0};
const allThrowsAway={...zero,attempts:3,away:3};
assert(franchiseQBStyleSplitHTML({results:[good(1,zero)]},'regular').includes('No passing attempts.'));
assert(franchiseQBStyleSplitHTML({results:[good(1,allThrowsAway)]},'regular').includes('Recorded passer rating: 39.6 on 3 attempts'));
assert.equal(franchiseQBStyleSplit({results:[good(1,zero)]},'regular').qualified,1);
assert(franchiseQBStyleSplitHTML({results:[]},'regular').includes('No complete, unique game records'));
assert.equal(franchiseQBStyleSplit({results:[{...good(1),points:null}]},'regular').qualified,0);
console.log('Franchise QB split: exact qualified totals, excluded duplicate/legacy/current/wrong split, zero targets and true throwaway rating, read-only.');
