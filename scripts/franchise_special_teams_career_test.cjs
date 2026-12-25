'use strict';
const fs=require('fs'),assert=require('assert/strict'),path=require('path'),source=fs.readFileSync(path.resolve(__dirname,'../index.html'),'utf8');
function get(s,n){const ls=s.split('\n'),i=ls.findIndex(x=>x.startsWith('function '+n+'('));assert(i>=0,n);return ls[i].endsWith('}')?ls[i]:ls.slice(i,ls.findIndex((x,j)=>j>i&&x==='}')+1).join('\n');}
const names=['blankFranchiseSpecialTeams','validFranchiseSpecialTeams','franchiseSpecialTeamsRecord','franchiseSpecialTeamsModel','franchiseSpecialTeamsValues','franchiseUniqueFinal','franchiseScoreFinals','franchiseSpecialTeamsCareerModel','franchiseSpecialTeamsCareerHTML','franchiseTileHTML','safeHistory'];
const A=new Function("const opponent=()=> 'HOU';"+names.map(n=>get(source,n)).join('\n')+'return {'+names.join(',')+'};')();
const stat=(a,kicks,classified=10)=>({snaps:10,classifiedSnaps:classified,kicks,...(a?{specialTeams:{...A.blankFranchiseSpecialTeams(),...a}}:{})});
const one=stat({fieldGoalAttempts:2,fieldGoalsMade:1,punts:1,placementSamples:1,netYards:40,inside20:1},3),
 two=stat({fieldGoalAttempts:3,fieldGoalsMade:2,punts:2,placementSamples:2,netYards:100,touchbacks:1},6),
 unknown=stat(null,2),post=stat({fieldGoalAttempts:1,fieldGoalsMade:1,punts:1,placementSamples:0},2);
const g=(week,stats,opponent='HOU')=>({week,stats,opponent,points:21,opp:17});
const c={year:4,team:'BUF',week:2,pending:true,results:[g(1,one),g(2,unknown)],postResults:[],gameStats:post,schedule:[[['BUF','HOU']],[['BUF','HOU']]],prior:[{year:1,stats:two},{year:2,results:[g(1,one)]},{year:2,results:[g(1,two)]},{year:3,results:[g(4,two),g(5,one),g(5,one)],postResults:[g(19,post)]}]};
const before=JSON.stringify(c),m=A.franchiseSpecialTeamsCareerModel(c);
assert.equal(m.excludedYears,2);
assert.deepEqual(m.regular.rows.map(x=>[x.year,x.active]),[[4,true],[3,false],[1,false]]);
assert.equal(m.regular.games,3);assert.equal(m.regular.saved,5);assert.equal(m.regular.known,8);assert.equal(m.regular.kicks,11);assert.equal(m.regular.sum.netYards,140);assert.equal(m.regular.sum.placementSamples,3);assert.equal(m.regular.sum.fieldGoalsMade,3);assert.equal(m.regular.sum.fieldGoalAttempts,5);
assert.deepEqual(A.franchiseSpecialTeamsValues(m.regular.sum),['3/5','60.0%',3,3,140,'46.7',1,1]);assert.equal(m.post.known,2);assert.equal(m.post.sum.fieldGoalAttempts,1);
const h=A.franchiseSpecialTeamsCareerHTML(c,m);assert.match(h,/2 ambiguous year records excluded/);assert.match(h,/2 invalid or ambiguous saved finals excluded/);assert.match(h,/Regular season career special teams seasons/);assert.match(h,/Playoffs career special teams seasons/);assert.match(h,/46.7/);assert(!h.includes('Year 2'));assert.equal(JSON.stringify(c),before);
console.log(JSON.stringify({pooledRates:true,regularAndPlayoffSeparate:true,duplicateYearsExcluded:true,duplicateFinalsExcluded:true,legacyNoBackfill:true,currentInProgressExcluded:true,readOnly:true}));
